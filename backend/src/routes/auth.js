const express=require('express');
const bcrypt=require('bcryptjs');
const db=require('../db');
const {requireAuth,cookieOptions,issueSession}=require('../auth');
const {ensureHandle}=require('../handle');
const {coderedEvent,venturexEvent}=require('../event');
const {limiter,fail,succeed}=require('../rateLimit');
const otpEmail=require('../otpEmail');
const {closedLoginMessage,findAllowedCoderedParticipant,isAllowedCoderedParticipant}=require('../participantLogin');
const router=express.Router();
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailOf=value=>String(value||'').trim().toLowerCase();
const validEmail=value=>{const email=emailOf(value);return EMAIL.test(email)?email:'';};
const participantDto=p=>({userId:p.id,role:'participant',eventId:p.event_id||null,eventKey:p.event_key||'codered26',name:p.name,email:p.email,participantId:p.participant_id,teamId:p.team_id,track:p.track,onboardingCompleted:p.onboarding_completed===true,villageTheme:p.village_theme||'default',username:p.username,avatarKey:p.avatar_key||'byte'});
const loginCodeMessage='A login code has been sent';
function missingAuthUser(error){
  const message=String(error?.message||'').toLowerCase();
  return error?.status===404||message.includes('user not found')||message.includes('unable to find user');
}
function existingAuthUser(error){
  const message=String(error?.message||'').toLowerCase();
  return /already|exist|registered/.test(message);
}

async function sendLoginCode(email,eventKey='codered26'){
  if(otpEmail.hasSmtp()){
    let result=await db.auth.admin.generateLink({type:'magiclink',email});
    if(result.error&&missingAuthUser(result.error)){
      const created=await db.auth.admin.createUser({email,email_confirm:true});
      if(created.error&&!existingAuthUser(created.error))throw created.error;
      result=await db.auth.admin.generateLink({type:'magiclink',email});
    }
    if(result.error)throw result.error;
    const code=result.data?.properties?.email_otp;
    if(!code)throw new Error('Supabase did not provide an email OTP');
    await otpEmail.sendOtp(email,code,eventKey);
    return;
  }
  const {error:otpError}=await db.createOtpAuth().signInWithOtp({email,options:{shouldCreateUser:true}});
  if(otpError)throw otpError;
}

async function allowedCoderedLogin(email){
  const found=await findAllowedCoderedParticipant(email);
  return found.data;
}

router.post('/otp/generate',limiter('otp-generate'),async(req,res,next)=>{try{
  const email=validEmail(req.body.email);
  if(!email)return res.status(400).json({message:'A valid email is required'});
  if(!(await allowedCoderedLogin(email)))return res.status(403).json({message:closedLoginMessage});
  await sendLoginCode(email);
  res.json({message:loginCodeMessage});
}catch(error){console.error('OTP delivery failed:',error);res.status(503).json({message:'Login codes are temporarily unavailable. Please try again later.'});}});

router.post('/otp/verify',limiter('otp-verify',{failuresOnly:true}),async(req,res,next)=>{try{
  const email=validEmail(req.body.email);
  const otp=String(req.body.otp||'').trim();
  if(!email||!/^\d{6,8}$/.test(otp))return res.status(400).json({message:'A valid email and 6–8 digit code are required'});
  const {error:verifyError}=await db.createOtpAuth().verifyOtp({email,token:otp,type:'email'});
  if(verifyError){fail(req);return res.status(401).json({message:'Invalid or expired code'});}
  const data=await allowedCoderedLogin(email);
  if(!data){fail(req);return res.status(403).json({message:closedLoginMessage});}
  succeed(req);
  const event=await coderedEvent();
  if(data.event_id&&event?.id&&data.event_id!==event.id)return res.status(403).json({message:'This email belongs to another event. Use that event login.'});
  issueSession(res,{userId:data.id,role:'participant',name:data.name,email,eventId:event?.id||data.event_id||null,eventKey:'codered26'});
  res.json({user:participantDto({...data,event_key:'codered26'})});
}catch(error){next(error);}});

router.post('/staff/login',limiter('login',{failuresOnly:true}),async(req,res,next)=>{try{
  const email=emailOf(req.body.email),password=String(req.body.password||''),role=req.body.role;
  const eventKey=req.body.eventKey||'codered26';
  if(!['admin','volunteer'].includes(role)||!['codered26','venturex26'].includes(eventKey)||!email||!password)return res.status(400).json({message:'Email, password, role and event are required'});
  const table=role==='admin'?'admins':'volunteers';
  const {data,error}=await db.from(table).select('id,name,email,password').eq('email',email).maybeSingle();
  if(error)throw error;
  if(!data||!(await bcrypt.compare(password,data.password))){fail(req);return res.status(401).json({message:'Invalid credentials'});}
  const event=await db.from('events').select('id').eq('event_key',eventKey).maybeSingle();
  if(event.error&&!['42P01','PGRST205'].includes(event.error.code))throw event.error;
  if(!event.data&&eventKey==='venturex26')return res.status(503).json({message:'VentureX is not configured yet'});
  if(event.data){
    const access=await db.from('staff_event_access').select('staff_id').eq('staff_id',data.id).eq('staff_role',role).eq('event_id',event.data.id).maybeSingle();
    if(access.error)throw access.error;
    if(!access.data)return res.status(403).json({message:'This staff account is not assigned to the selected event'});
  }
  succeed(req);
  const user={userId:data.id,role,name:data.name,email:data.email,eventKey,eventId:event.data?.id||null};
  issueSession(res,user);res.json({user});
}catch(error){next(error);}});

router.get('/me',requireAuth,async(req,res,next)=>{try{const table=req.user.role==='participant'?'participants':req.user.role==='volunteer'?'volunteers':req.user.role==='admin'?'admins':null;if(!table)return res.status(401).json({message:'Invalid session role'});const columns=req.user.role==='participant'?'*':'id,name,email';let result=await db.from(table).select(columns).eq('id',req.user.userId).maybeSingle();if(req.user.role!=='participant'&&!result.data&&req.user.email)result=await db.from(table).select(columns).eq('email',emailOf(req.user.email)).maybeSingle();if(result.error)throw result.error;if(!result.data)return res.status(404).json({message:'Account no longer exists'});if(req.user.role==='participant'){const eventKey=req.user.eventKey||'codered26';if(result.data.event_id){const event=eventKey==='venturex26'?await venturexEvent():await coderedEvent();if(event&&result.data.event_id!==event.id)return res.status(401).json({message:'Sign in again with the event for this account'});if(eventKey==='venturex26'&&event&&event.status!=='open')return res.status(403).json({message:'VentureX registration is not open yet'});if(eventKey!=='venturex26'&&!isAllowedCoderedParticipant(result.data))return res.status(403).json({message:closedLoginMessage});}else if(eventKey!=='venturex26'&&!isAllowedCoderedParticipant(result.data))return res.status(403).json({message:closedLoginMessage});if(req.user.eventId&&result.data.event_id&&result.data.event_id!==req.user.eventId)return res.status(401).json({message:'Session event no longer matches participant'});}if(req.user.eventId&&req.user.role!=='participant'){const access=await db.from('staff_event_access').select('staff_id').eq('staff_id',result.data.id).eq('staff_role',req.user.role).eq('event_id',req.user.eventId).maybeSingle();if(access.error)throw access.error;if(!access.data)return res.status(403).json({message:'Staff event access was removed'});}const participant=req.user.role==='participant'?await ensureHandle(result.data,'*',result.data.event_id):result.data;res.json({user:req.user.role==='participant'?participantDto({...participant,event_key:req.user.eventKey||'codered26'}):{userId:result.data.id,role:req.user.role,name:result.data.name,email:result.data.email,eventId:req.user.eventId||null,eventKey:req.user.eventKey||'codered26'}});}catch(error){next(error);}});
router.post('/logout',(_req,res)=>{res.clearCookie('token',cookieOptions());res.json({message:'Logged out'});});
module.exports=router;
module.exports.sendLoginCode=sendLoginCode;
