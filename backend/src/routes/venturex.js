const express=require('express');
const db=require('../db');
const {optionalUser,requireAuth,issueSession}=require('../auth');
const {UUID,createToken,encryptToken,hashToken,pair,safeUrl,connectionStatus}=require('../nfc');
const {limiter,fail,succeed}=require('../rateLimit');
const {sendLoginCode}=require('./auth');
const {handleFromName}=require('../handle');
const {resourceEligibility,reissueReturnedBag}=require('./nfc');
const {ensureTagId,badgeForTag}=require('./qr');
const {validCard,cardIdentity,checkVolunteerResource,recordVolunteerResource}=require('./volunteerQr');
const {issueExtra,resourceActivity}=require('./operations');
const config=require('../config');
const router=express.Router();
const validBadge=value=>/^VX26(?:00[1-9]|0[1-9][0-9]|1[0-2][0-9]|130)$/.test(value);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/status',async(_req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  res.json({eventKey:'venturex26',status:event.status,registrationOpen:event.status==='open'});
}catch(error){next(error);}});

async function venturexEvent(){
  const result=await db.from('events').select('id,status').eq('event_key','venturex26').maybeSingle();
  if(result.error&&['42P01','PGRST205'].includes(result.error.code))return null;
  if(result.error)throw result.error;
  return result.data;
}
async function allowed(user,eventId){
  if(user.eventKey!=='venturex26')return false;
  if(user.role==='participant'){
    const event=await venturexEvent();
    if(!event||event.status!=='open')return false;
    const result=await db.from('participants').select('id').eq('id',user.userId).eq('event_id',eventId).maybeSingle();
    if(result.error)throw result.error;
    return Boolean(result.data);
  }
  if(!['volunteer','admin'].includes(user.role))return false;
  const result=await db.from('staff_event_access').select('staff_id').eq('staff_id',user.userId).eq('staff_role',user.role).eq('event_id',eventId).maybeSingle();
  if(result.error)throw result.error;
  return Boolean(result.data);
}
async function volunteerFor(user,eventId){
  return user.role==='volunteer'&&await allowed(user,eventId);
}
async function staffFor(user,eventId){return ['admin','volunteer'].includes(user.role)&&await allowed(user,eventId);}
async function administratorFor(user,eventId){return user.role==='admin'&&await allowed(user,eventId);}
router.get('/admin/staff',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const [admins,volunteers]=await Promise.all([db.from('admins').select('id,name,email').order('name'),db.from('volunteers').select('id,name,email').order('name')]);
  if(admins.error)throw admins.error;if(volunteers.error)throw volunteers.error;
  res.json({staff:[...(admins.data||[]).map(row=>({...row,role:'admin'})),...(volunteers.data||[]).map(row=>({...row,role:'volunteer'}))]});
}catch(error){next(error);}});
router.get('/admin/roster',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const result=await db.from('participants').select('id,name,email,participant_id,team_id,track,hall,seat_number,onboarding_completed,created_at').eq('event_id',event.id).order('created_at',{ascending:false}).limit(2000);
  if(result.error)throw result.error;
  res.json({participants:result.data||[]});
}catch(error){next(error);}});
router.get('/admin/resources',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const result=await db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('event_id',event.id).order('name');
  if(result.error)throw result.error;
  res.json({resources:result.data||[]});
}catch(error){next(error);}});
router.post('/admin/resources',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const name=String(req.body.name||'').trim(),category=String(req.body.category||'other').trim().toLowerCase(),totalQuantity=Number(req.body.totalQuantity);
  if(!name||name.length>100||!['food','accommodation','chill_room','coffee','other'].includes(category)||!Number.isInteger(totalQuantity)||totalQuantity<0||totalQuantity>100000)return res.status(400).json({message:'Valid resource name, category and quantity are required'});
  const result=await db.from('resources').insert({event_id:event.id,name,category,total_quantity:totalQuantity,distributed_quantity:0}).select('id,name,category,total_quantity,distributed_quantity').single();
  if(result.error)throw result.error;
  res.status(201).json({resource:result.data});
}catch(error){next(error);}});
router.patch('/admin/resources/:id',requireAuth,async(req,res,next)=>{try{
  if(!UUID.test(req.params.id)||!Number.isInteger(req.body.totalQuantity)||req.body.totalQuantity<0||req.body.totalQuantity>100000)return res.status(400).json({message:'Valid resource ID and quantity are required'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const existing=await db.from('resources').select('distributed_quantity').eq('id',req.params.id).eq('event_id',event.id).maybeSingle();
  if(existing.error)throw existing.error;
  if(!existing.data)return res.status(404).json({message:'VentureX resource not found'});
  if(req.body.totalQuantity<existing.data.distributed_quantity)return res.status(409).json({message:'Quantity cannot be less than already distributed'});
  const result=await db.from('resources').update({total_quantity:req.body.totalQuantity}).eq('id',req.params.id).eq('event_id',event.id).lte('distributed_quantity',req.body.totalQuantity).select('id,name,category,total_quantity,distributed_quantity').maybeSingle();
  if(result.error)throw result.error;
  if(!result.data)return res.status(409).json({message:'Resource quantity changed; reload and try again'});
  res.json({resource:result.data});
}catch(error){next(error);}});
router.get('/staff/access',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='admin'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const result=await db.from('staff_event_access').select('staff_id,staff_role').eq('event_id',event.id);
  if(result.error)throw result.error;
  res.json({access:result.data||[]});
}catch(error){next(error);}});
router.put('/staff/access',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='admin'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const {staffId,role,enabled}=req.body;
  if(!UUID.test(staffId||'')||!['admin','volunteer'].includes(role)||typeof enabled!=='boolean')return res.status(400).json({message:'Valid staff ID, role and enabled value are required'});
  if(role==='admin'&&staffId===req.user.userId&&!enabled)return res.status(409).json({message:'You cannot remove your own event access'});
  const table=role==='admin'?'admins':'volunteers';
  const staff=await db.from(table).select('id').eq('id',staffId).maybeSingle();
  if(staff.error)throw staff.error;
  if(!staff.data)return res.status(404).json({message:'Staff account not found'});
  const key={staff_id:staffId,staff_role:role,event_id:event.id};
  const result=enabled?await db.from('staff_event_access').upsert(key,{onConflict:'staff_id,staff_role,event_id'}):await db.from('staff_event_access').delete().eq('staff_id',staffId).eq('staff_role',role).eq('event_id',event.id);
  if(result.error)throw result.error;
  res.json({staffId,role,enabled});
}catch(error){next(error);}});
async function badgeOwner(code,eventId){
  const badge=await db.from('qr_badges').select('tag_id').eq('badge_number',code).eq('event_id',eventId).maybeSingle();
  if(badge.error)throw badge.error;
  if(!badge.data?.tag_id)return null;
  const tag=await db.from('participant_tags').select('id,participant_id,public_token_hash,status').eq('id',badge.data.tag_id).eq('event_id',eventId).maybeSingle();
  if(tag.error)throw tag.error;
  if(tag.data?.status!=='active')return null;
  const participant=await db.from('participants').select('id,name,participant_id,team_id').eq('id',tag.data.participant_id).eq('event_id',eventId).maybeSingle();
  if(participant.error)throw participant.error;
  return participant.data?{tag:tag.data,participant:participant.data}:null;
}

const emailOf=value=>String(value||'').trim().toLowerCase();
const exactIlike=value=>String(value).replace(/\\/g,'\\\\').replace(/%/g,'\\%').replace(/_/g,'\\_');
const validEmail=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
function eventOpen(event,res){
  if(!event){res.status(503).json({message:'VentureX is not configured yet'});return false;}
  if(event.status!=='open'){res.status(423).json({message:'VentureX registration is not open yet'});return false;}
  return true;
}
router.post('/auth/otp/generate',limiter('otp-generate'),async(req,res,next)=>{try{
  const email=emailOf(req.body.email);
  if(!validEmail(email))return res.status(400).json({message:'A valid email is required'});
  const event=await venturexEvent();
  if(!eventOpen(event,res))return;
  let participant=await db.from('participants').select('id').eq('email',email).eq('event_id',event.id).maybeSingle();
  if(!participant.error&&!participant.data)participant=await db.from('participants').select('id').ilike('email',exactIlike(email)).eq('event_id',event.id).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data)return res.status(403).json({message:'This email is not registered for VentureX 26'});
  await sendLoginCode(email,'venturex26');
  res.json({message:'A login code has been sent'});
}catch(error){next(error);}});
router.post('/auth/otp/verify',limiter('otp-verify',{failuresOnly:true}),async(req,res,next)=>{try{
  const email=emailOf(req.body.email);
  const otp=String(req.body.otp||'').trim();
  if(!validEmail(email)||!/^\d{6,8}$/.test(otp))return res.status(400).json({message:'A valid email and 6-8 digit code are required'});
  const event=await venturexEvent();
  if(!eventOpen(event,res))return;
  const {error:verifyError}=await db.createOtpAuth().verifyOtp({email,token:otp,type:'email'});
  if(verifyError){fail(req);return res.status(401).json({message:'Invalid or expired code'});}
  let participant=await db.from('participants').select('*').eq('email',email).eq('event_id',event.id).maybeSingle();
  if(!participant.error&&!participant.data)participant=await db.from('participants').select('*').ilike('email',exactIlike(email)).eq('event_id',event.id).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data){fail(req);return res.status(403).json({message:'This email is not registered for VentureX 26'});}
  succeed(req);
  issueSession(res,{userId:participant.data.id,role:'participant',eventId:event.id,eventKey:'venturex26',name:participant.data.name,email});
  res.json({user:{userId:participant.data.id,role:'participant',eventId:event.id,eventKey:'venturex26',name:participant.data.name,email,participantId:participant.data.participant_id,onboardingCompleted:participant.data.onboarding_completed===true}});
}catch(error){next(error);}});

const PROFILE='id,name,email,participant_id,team_id,track,hall,seat_number,username,bio,linkedin_url,portfolio_url,avatar_key,onboarding_completed';
router.get('/me',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const result=await db.from('participants').select(PROFILE).eq('id',req.user.userId).eq('event_id',event.id).maybeSingle();
  if(result.error)throw result.error;
  if(!result.data)return res.status(404).json({message:'Participant not found'});
  res.json({participant:result.data});
}catch(error){next(error);}});
router.patch('/me',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const allowedFields={bio:180,linkedin_url:500,portfolio_url:500,avatar_key:40};
  const changes={};
  for(const [key,limit] of Object.entries(allowedFields))if(Object.hasOwn(req.body,key)){
    if(typeof req.body[key]!=='string'||req.body[key].trim().length>limit)return res.status(400).json({message:`Invalid ${key}`});
    changes[key]=req.body[key].trim()||null;
  }
  if(!Object.keys(changes).length)return res.status(400).json({message:'No supported profile fields provided'});
  for(const key of ['linkedin_url','portfolio_url'])if(changes[key]){try{if(!['http:','https:'].includes(new URL(changes[key]).protocol))throw Error();}catch{return res.status(400).json({message:`${key} must be an http(s) URL`});}}
  // The name comes from the registration for this email, so a name sent by the browser is ignored.
  const current=await db.from('participants').select('name').eq('id',req.user.userId).eq('event_id',event.id).maybeSingle();
  if(current.error)throw current.error;
  if(!current.data)return res.status(404).json({message:'Participant not found'});
  const username=handleFromName(current.data.name);
  if(!username)return res.status(409).json({message:'Your registration has no name yet. Ask the help desk to add it.'});
  changes.username=username;
  changes.onboarding_completed=true;
  const result=await db.from('participants').update(changes).eq('id',req.user.userId).eq('event_id',event.id).select(PROFILE).maybeSingle();
  if(result.error?.code==='23505')return res.status(409).json({message:'This profile name is already in use'});
  if(result.error)throw result.error;
  if(!result.data)return res.status(404).json({message:'Participant not found'});
  res.json({participant:result.data});
}catch(error){next(error);}});

router.get('/announcements',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX access required'});
  const audience=req.user.role==='participant'?['all','participants']:['all','volunteers'];
  const result=await db.from('announcements').select('id,title,message,priority,created_at').eq('event_id',event.id).in('audience',audience).order('created_at',{ascending:false}).limit(50);
  if(result.error)throw result.error;
  res.json({announcements:result.data||[]});
}catch(error){next(error);}});
router.post('/announcements',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const title=String(req.body.title||'').trim(),message=String(req.body.message||'').trim();
  const priority=['low','medium','high'].includes(req.body.priority)?req.body.priority:'medium';
  const audience=['all','participants','volunteers'].includes(req.body.audience)?req.body.audience:'all';
  if(!title||title.length>120||!message||message.length>1000)return res.status(400).json({message:'Title and message are required within their length limits'});
  const result=await db.from('announcements').insert({event_id:event.id,title,message,priority,audience}).select('id,title,message,priority,audience,created_at').single();
  if(result.error)throw result.error;
  res.status(201).json({announcement:result.data});
}catch(error){next(error);}});
router.get('/help',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX access required'});
  let query=db.from('help_requests').select('id,user_id,description,category,priority,status,created_at').eq('event_id',event.id).order('created_at',{ascending:false});
  if(req.user.role==='participant')query=query.eq('user_id',req.user.userId);
  const result=await query;
  if(result.error)throw result.error;
  res.json({helpRequests:result.data||[]});
}catch(error){next(error);}});
router.post('/help',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const description=String(req.body.description||'').trim().slice(0,1000);
  const category=['general','technical','food','accommodation','medical'].includes(req.body.category)?req.body.category:'general';
  const priority=['low','medium','high','urgent'].includes(req.body.priority)?req.body.priority:'medium';
  if(description.length<10)return res.status(400).json({message:'Describe the issue in at least 10 characters'});
  const result=await db.from('help_requests').insert({event_id:event.id,user_id:req.user.userId,description,category,priority,status:'pending'}).select('id,description,category,priority,status,created_at').single();
  if(result.error)throw result.error;
  res.status(201).json({helpRequest:result.data});
}catch(error){next(error);}});
router.patch('/help/:id/resolve',requireAuth,async(req,res,next)=>{try{
  if(!UUID.test(req.params.id))return res.status(400).json({message:'Invalid request ID'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!['admin','volunteer'].includes(req.user.role)||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  const result=await db.from('help_requests').update({status:'resolved',resolved_by:req.user.userId,resolved_at:new Date().toISOString()}).eq('id',req.params.id).eq('event_id',event.id).eq('status','pending').select('id,status,resolved_at').maybeSingle();
  if(result.error)throw result.error;
  if(!result.data)return res.status(409).json({message:'Request was already resolved or belongs to another event'});
  res.json({helpRequest:result.data});
}catch(error){next(error);}});

router.get('/qr/:code',async(req,res,next)=>{try{
  if(!validBadge(req.params.code))return res.status(400).json({message:'Badge ID must be VX26001-VX26130'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  const badge=await db.from('qr_badges').select('badge_number,tag_id').eq('badge_number',req.params.code).eq('event_id',event.id).maybeSingle();
  if(badge.error)throw badge.error;
  if(!badge.data)return res.status(404).json({message:'VentureX badge not found'});
  if(!badge.data.tag_id)return res.json({status:'unassigned',badgeId:req.params.code});
  const user=await optionalUser(req);
  if(!user)return res.json({status:'login_required',badgeId:req.params.code});
  if(!(await allowed(user,event.id)))return res.status(403).json({message:'VentureX access required'});
  const tag=await db.from('participant_tags').select('participant_id,status').eq('id',badge.data.tag_id).eq('event_id',event.id).maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data||tag.data.status!=='active')return res.status(410).json({message:'Badge is inactive'});
  const participant=await db.from('participants').select('id,name,username,bio,participant_id,team_id,linkedin_url,portfolio_url').eq('id',tag.data.participant_id).eq('event_id',event.id).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data)return res.status(409).json({message:'Badge assignment does not match VentureX'});
  let friendStatus='none';
  if(user.role==='participant'&&user.userId!==participant.data.id){
    const ids=pair(user.userId,participant.data.id);
    const row=await db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high).eq('event_id',event.id).maybeSingle();
    if(row.error)throw row.error;
    friendStatus=connectionStatus(row.data,user.userId);
  }
  res.json({status:'assigned',badgeId:req.params.code,viewerRole:user.role,isSelf:user.role==='participant'&&user.userId===participant.data.id,friendStatus,participant:{name:participant.data.name,username:participant.data.username,bio:participant.data.bio,participantId:participant.data.participant_id,teamId:participant.data.team_id,linkedin:safeUrl(participant.data.linkedin_url),portfolio:safeUrl(participant.data.portfolio_url)}});
}catch(error){next(error);}});

router.put('/qr/:code/assignment',requireAuth,async(req,res,next)=>{try{
  if(!validBadge(req.params.code)||!UUID.test(req.body.tagId||''))return res.status(400).json({message:'Valid VentureX badge and tag IDs are required'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='admin'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const tag=await db.from('participant_tags').select('id,participant_id').eq('id',req.body.tagId).eq('event_id',event.id).eq('status','active').maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data)return res.status(409).json({message:'Active participant identity required'});
  const participant=await db.from('participants').select('id').eq('id',tag.data.participant_id).eq('event_id',event.id).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data)return res.status(409).json({message:'Participant is not registered for VentureX'});
  const assigned=await db.from('qr_badges').update({tag_id:tag.data.id,assigned_at:new Date().toISOString(),assigned_by:req.user.userId}).eq('badge_number',req.params.code).eq('event_id',event.id).is('tag_id',null).select('badge_number').maybeSingle();
  if(assigned.error?.code==='23505')return res.status(409).json({message:'Identity already has a badge'});
  if(assigned.error)throw assigned.error;
  if(!assigned.data)return res.status(409).json({message:'Badge is unavailable or already assigned'});
  res.json({assigned:true,badgeId:req.params.code});
}catch(error){next(error);}});

// Onboarding: a participant scans any free VentureX QR and it becomes theirs.
// The update only matches a free badge and tag_id is unique, so simultaneous scans cannot share one.
router.post('/qr/:code/claim',requireAuth,async(req,res,next)=>{try{
  const code=req.params.code;
  if(!validBadge(code))return res.status(400).json({message:'Badge ID must be VX26001-VX26130'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const done=()=>res.json({message:`${code} is now linked to your profile.`,badge:{badgeId:code,path:`/venturex/qr/${code}`}});
  const alreadyLinked=mine=>mine===code?done():res.status(409).json({message:`Your profile is already linked to ${mine}. Ask an organizer if you need to change it.`});
  const taken=()=>res.status(409).json({message:`${code} is already linked to someone else. Scan another QR.`});
  const badge=await db.from('qr_badges').select('badge_number,tag_id').eq('badge_number',code).eq('event_id',event.id).maybeSingle();
  if(badge.error)throw badge.error;
  if(!badge.data)return res.status(404).json({message:'VentureX badge not found'});
  const tagId=await ensureTagId(req.user.userId,event);
  if(!tagId)return res.status(409).json({message:'Could not prepare your badge. Scan again.'});
  const mine=await badgeForTag(tagId,event);
  if(mine)return alreadyLinked(mine);
  if(badge.data.tag_id)return taken();
  const linked=await db.from('qr_badges').update({tag_id:tagId,assigned_at:new Date().toISOString(),assigned_by:req.user.userId}).eq('badge_number',code).eq('event_id',event.id).is('tag_id',null).select('badge_number').maybeSingle();
  if(linked.error&&linked.error.code!=='23505')throw linked.error;
  if(linked.data)return done();
  const now=await badgeForTag(tagId,event);
  return now?alreadyLinked(now):taken();
}catch(error){next(error);}});

router.get('/resources',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await staffFor(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  const result=await db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('event_id',event.id).order('name');
  if(result.error)throw result.error;
  res.json({resources:result.data||[]});
}catch(error){next(error);}});

router.get('/resources/:resourceId/check',requireAuth,async(req,res,next)=>{try{
  if(!UUID.test(req.params.resourceId)||!validBadge(req.query.badgeId||''))return res.status(400).json({message:'Valid resource and badge IDs are required'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await volunteerFor(req.user,event.id)))return res.status(403).json({message:'VentureX volunteer access required'});
  const owner=await badgeOwner(req.query.badgeId,event.id);
  if(!owner)return res.status(410).json({message:'Badge is unassigned or inactive'});
  const resource=await db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',req.params.resourceId).eq('event_id',event.id).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found in VentureX'});
  const teamScoped=resource.data.category==='accommodation'||resource.data.name.toLowerCase().includes('bag');
  let participantIds=[owner.participant.id];
  if(teamScoped&&owner.participant.team_id){
    const team=await db.from('participants').select('id').eq('event_id',event.id).eq('team_id',owner.participant.team_id);
    if(team.error)throw team.error;
    participantIds=(team.data||[]).map(person=>person.id);
  }
  const history=await db.from('transactions').select('action').eq('resource_id',resource.data.id).eq('event_id',event.id).in('user_id',participantIds).in('action',['claim','return']);
  if(history.error)throw history.error;
  const claims=(history.data||[]).filter(item=>item.action==='claim').length;
  const returns=(history.data||[]).filter(item=>item.action==='return').length;
  res.json({badgeId:req.query.badgeId,participant:{name:owner.participant.name,participantId:owner.participant.participant_id,teamId:owner.participant.team_id},resource:resourceEligibility(resource.data,claims,returns)});
}catch(error){next(error);}});

router.post('/resources/:resourceId/action',requireAuth,async(req,res,next)=>{try{
  const {badgeId,action,requestId}=req.body;
  if(!UUID.test(req.params.resourceId)||!validBadge(badgeId||'')||!UUID.test(requestId||'')||!['claim','return'].includes(action))return res.status(400).json({message:'Valid badge, resource, action, and request ID are required'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await volunteerFor(req.user,event.id)))return res.status(403).json({message:'VentureX volunteer access required'});
  const owner=await badgeOwner(badgeId,event.id);
  if(!owner)return res.status(410).json({message:'Badge is unassigned or inactive'});
  const result=await db.rpc('process_event_resource_action',{p_event_id:event.id,p_tag_hash:owner.tag.public_token_hash,p_resource_id:req.params.resourceId,p_volunteer_id:req.user.userId,p_action:action,p_request_id:requestId});
  if(result.error&&action==='claim'&&String(result.error.message||'').includes('Claim limit reached')){
    const retried=await reissueReturnedBag({participant:owner.participant,tagId:owner.tag.id,resourceId:req.params.resourceId,volunteerId:req.user.userId,requestId,event});
    if(retried?.data)return res.json({message:retried.data.duplicate?'Action already recorded':`${retried.data.resourceName} issued for ${retried.data.participantName}`,result:retried.data});
    if(retried?.blocked)return res.status(409).json({message:retried.blocked});
  }
  if(result.error)return res.status(409).json({message:result.error.message});
  res.json({message:result.data.duplicate?'Action already recorded':`${result.data.resourceName} ${action==='claim'?'issued':'returned'} for ${result.data.participantName}`,result:result.data});
}catch(error){next(error);}});

router.get('/resources/:id/activity',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await staffFor(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  await resourceActivity(req,res,event);
}catch(error){next(error);}});
router.post('/resources/:id/extra',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await volunteerFor(req.user,event.id)))return res.status(403).json({message:'VentureX volunteer access required'});
  await issueExtra(req,res,event);
}catch(error){next(error);}});

// CodeRed volunteers use their printed vol cards for VentureX food. Claims count per event resource.
function forVolunteerCard(handle){
  return async(req,res,next)=>{try{
    if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
    const event=await venturexEvent();
    if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
    if(!(await volunteerFor(req.user,event.id)))return res.status(403).json({message:'VentureX volunteer access required'});
    const identity=await cardIdentity(req.params.code);
    if(identity?.missing)return res.status(503).json({message:'Volunteer cards are not configured yet'});
    if(!identity)return res.status(404).json({message:'Volunteer card not found'});
    await handle(req,res,event,identity);
  }catch(error){next(error);}};
}
router.get('/volunteer-cards/:code/check',requireAuth,forVolunteerCard(checkVolunteerResource));
router.post('/volunteer-cards/:code/action',requireAuth,forVolunteerCard(recordVolunteerResource));

router.get('/pass',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const tag=await db.from('participant_tags').select('id').eq('participant_id',req.user.userId).eq('event_id',event.id).eq('status','active').maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data)return res.json({badge:null});
  const badge=await db.from('qr_badges').select('badge_number').eq('tag_id',tag.data.id).eq('event_id',event.id).maybeSingle();
  if(badge.error)throw badge.error;
  res.json({badge:badge.data?{badgeId:badge.data.badge_number,path:`/venturex/qr/${badge.data.badge_number}`}:null});
}catch(error){next(error);}});

router.get('/event',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX access required'});
  if(req.user.role!=='participant')return res.json({assignment:null,schedule:config.venturexSchedule||[]});
  const person=await db.from('participants').select('participant_id,team_id,track,hall,seat_number').eq('id',req.user.userId).eq('event_id',event.id).maybeSingle();
  if(person.error)throw person.error;
  if(!person.data)return res.status(404).json({message:'Participant not found'});
  res.json({assignment:{participantId:person.data.participant_id,teamId:person.data.team_id,track:person.data.track,hall:person.data.hall,seatNumber:person.data.seat_number},schedule:config.venturexSchedule||[]});
}catch(error){next(error);}});

router.get('/admin/badges',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const badges=await db.from('qr_badges').select('badge_number,tag_id,assigned_at').eq('event_id',event.id).order('badge_number');
  if(badges.error)throw badges.error;
  res.json({badges:badges.data||[]});
}catch(error){next(error);}});

router.post('/badges/issue',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!['admin','volunteer'].includes(req.user.role)||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  if(!UUID.test(req.body.participantId||''))return res.status(400).json({message:'A valid participant ID is required'});
  const participant=await db.from('participants').select('id,name,participant_id').eq('id',req.body.participantId).eq('event_id',event.id).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data)return res.status(404).json({message:'VentureX participant not found'});
  let tag=await db.from('participant_tags').select('id').eq('participant_id',participant.data.id).eq('event_id',event.id).eq('status','active').maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data){
    const token=createToken();
    const inserted=await db.from('participant_tags').insert({participant_id:participant.data.id,event_id:event.id,public_token_hash:hashToken(token),public_token_ciphertext:encryptToken(token),token_hint:token.slice(-8),assigned_by:req.user.userId,assigned_by_role:req.user.role}).select('id').single();
    if(inserted.error?.code==='23505')tag=await db.from('participant_tags').select('id').eq('participant_id',participant.data.id).eq('event_id',event.id).eq('status','active').maybeSingle();
    else tag=inserted;
    if(tag.error)throw tag.error;
  }
  res.status(201).json({tagId:tag.data.id,participant:participant.data});
}catch(error){next(error);}});

function publicProfile(p){return{name:p.name,participantId:p.participant_id,teamId:p.team_id,track:p.track,username:p.username,bio:p.bio,avatarKey:p.avatar_key||'byte',linkedin:safeUrl(p.linkedin_url),portfolio:safeUrl(p.portfolio_url)};}
router.get('/network/stats',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const id=req.user.userId;
  const [views,scans,low,high]=await Promise.all([
    db.from('profile_scans').select('id',{count:'exact',head:true}).eq('profile_id',id).eq('event_id',event.id),
    db.from('profile_scans').select('id',{count:'exact',head:true}).eq('scanner_id',id).eq('event_id',event.id),
    db.from('participant_connections').select('low_tapped_high_at,high_tapped_low_at').eq('participant_low_id',id).eq('event_id',event.id),
    db.from('participant_connections').select('low_tapped_high_at,high_tapped_low_at').eq('participant_high_id',id).eq('event_id',event.id),
  ]);
  const failed=[views,scans,low,high].find(result=>result.error);if(failed)throw failed.error;
  const outgoing=(low.data||[]).filter(r=>r.low_tapped_high_at).length+(high.data||[]).filter(r=>r.high_tapped_low_at).length;
  const incoming=(low.data||[]).filter(r=>r.high_tapped_low_at).length+(high.data||[]).filter(r=>r.low_tapped_high_at).length;
  res.json({profileViews:(views.count||0)+incoming,connectionsMade:(scans.count||0)+outgoing});
}catch(error){next(error);}});
router.get('/network/connections',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const id=req.user.userId;
  const [low,high]=await Promise.all([
    db.from('participant_connections').select('*').eq('participant_low_id',id).eq('event_id',event.id),
    db.from('participant_connections').select('*').eq('participant_high_id',id).eq('event_id',event.id),
  ]);
  if(low.error)throw low.error;if(high.error)throw high.error;
  const rows=[...(low.data||[]),...(high.data||[])];
  const otherIds=[...new Set(rows.map(r=>r.participant_low_id===id?r.participant_high_id:r.participant_low_id))];
  if(!otherIds.length)return res.json({connections:[]});
  const profiles=await db.from('participants').select('id,name,username,bio,avatar_key,team_id,track,participant_id,linkedin_url,portfolio_url').in('id',otherIds).eq('event_id',event.id);
  if(profiles.error)throw profiles.error;const byId=new Map((profiles.data||[]).map(p=>[p.id,p]));
  const connections=rows.map(row=>{const selfLow=row.participant_low_id===id;const profile=byId.get(selfLow?row.participant_high_id:row.participant_low_id);return profile?{...publicProfile(profile),id:profile.id,status:connectionStatus(row,id),mutual:Boolean(row.low_tapped_high_at&&row.high_tapped_low_at),connectedAt:row.first_connected_at}:null;}).filter(Boolean);
  res.json({connections});
}catch(error){next(error);}});
router.get('/network/profiles/:username',async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  const result=await db.from('participants').select('id,name,participant_id,team_id,track,username,bio,linkedin_url,portfolio_url,avatar_key').ilike('username',String(req.params.username||'').toLowerCase()).eq('event_id',event.id).eq('onboarding_completed',true).maybeSingle();
  if(result.error)throw result.error;if(!result.data)return res.status(404).json({message:'Player not found'});
  const scans=await db.from('profile_scans').select('id',{count:'exact',head:true}).eq('profile_id',result.data.id).eq('event_id',event.id);if(scans.error)throw scans.error;
  res.json({profile:{...publicProfile(result.data),scanCount:scans.count||0}});
}catch(error){next(error);}});
router.post('/network/profiles/:username/scan',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const username=String(req.params.username||'').toLowerCase();
  const target=await db.from('participants').select('id,name,username').ilike('username',username).eq('event_id',event.id).eq('onboarding_completed',true).maybeSingle();
  if(target.error)throw target.error;if(!target.data)return res.status(404).json({message:'Player card not found'});
  if(target.data.id===req.user.userId)return res.status(400).json({message:'That is your own player card',self:true});
  const saved=await db.from('profile_scans').upsert({profile_id:target.data.id,scanner_id:req.user.userId,event_id:event.id},{onConflict:'profile_id,scanner_id',ignoreDuplicates:true});
  if(saved.error)throw saved.error;res.json({message:`You connected with ${target.data.name}.`,profile:target.data});
}catch(error){next(error);}});
async function pendingVenturexRequest(req,res,eventId){
  const otherId=String(req.params.id||'');
  if(!UUID.test(otherId)){res.status(400).json({message:'Invalid request'});return null;}
  const ids=pair(req.user.userId,otherId);
  const row=await db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high).eq('event_id',eventId).maybeSingle();
  if(row.error)throw row.error;
  if(!row.data||connectionStatus(row.data,req.user.userId)!=='received'){res.status(404).json({message:'No pending friend request from this player'});return null;}
  return {ids,row:row.data};
}
router.post('/network/requests/:id/accept',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const found=await pendingVenturexRequest(req,res,event.id);if(!found)return;
  const tap=found.ids.actorIsLow?'low_tapped_high_at':'high_tapped_low_at';
  const saved=await db.from('participant_connections').update({[tap]:new Date().toISOString()}).eq('participant_low_id',found.ids.low).eq('participant_high_id',found.ids.high).eq('event_id',event.id);
  if(saved.error)throw saved.error;res.json({message:'You are now friends!',status:'friends'});
}catch(error){next(error);}});
router.post('/network/requests/:id/decline',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const found=await pendingVenturexRequest(req,res,event.id);if(!found)return;
  const removed=await db.from('participant_connections').delete().eq('participant_low_id',found.ids.low).eq('participant_high_id',found.ids.high).eq('event_id',event.id);
  if(removed.error)throw removed.error;res.json({message:'Request declined'});
}catch(error){next(error);}});
router.post('/network/connect',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(req.user.role!=='participant'||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX participant access required'});
  const badgeId=String(req.body.badgeId||'');
  if(!validBadge(badgeId))return res.status(400).json({message:'Scan a VentureX participant QR'});
  const owner=await badgeOwner(badgeId,event.id);
  if(!owner)return res.status(410).json({message:'Badge is unassigned or inactive'});
  if(owner.participant.id===req.user.userId)return res.status(400).json({message:'You cannot connect with your own badge'});
  const ids=pair(req.user.userId,owner.participant.id);
  const tap=ids.actorIsLow?'low_tapped_high_at':'high_tapped_low_at';
  const existing=await db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high).eq('event_id',event.id).maybeSingle();
  if(existing.error)throw existing.error;
  const payload=existing.data?{...existing.data,[tap]:existing.data[tap]||new Date().toISOString()}:{participant_low_id:ids.low,participant_high_id:ids.high,event_id:event.id,[tap]:new Date().toISOString()};
  const saved=await db.from('participant_connections').upsert({...payload,event_id:event.id}).select().single();
  if(saved.error)throw saved.error;
  const mutual=Boolean(saved.data.low_tapped_high_at&&saved.data.high_tapped_low_at);
  res.json({message:mutual?'You are now friends!':'Friend request sent',mutual,status:mutual?'friends':'sent',username:owner.participant.name});
}catch(error){next(error);}});

const demoWifi={ssid:'VENTUREX-26',password:'venturex26',demo:true};
router.get('/wifi',requireAuth,async(req,res,next)=>{try{
  res.set('Cache-Control','private, no-store');
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX access required'});
  if(!['participant','admin'].includes(req.user.role))return res.status(403).json({message:'Participant or admin access required'});
  const result=await db.from('event_wifi').select('ssid,password').eq('event_id',event.id).maybeSingle();
  if(result.error&&!['PGRST205','42P01','42703'].includes(result.error.code))throw result.error;
  const wifi=result.data?{...result.data,demo:false}:demoWifi;
  res.json(req.user.role==='admin'?{...wifi,canSave:!result.error}:wifi);
}catch(error){next(error);}});
router.put('/wifi',requireAuth,async(req,res,next)=>{try{
  res.set('Cache-Control','private, no-store');
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const ssid=String(req.body.ssid||'').trim(),password=String(req.body.password||'');
  if(!ssid||Buffer.byteLength(ssid)>32||!password.trim()||password.length>64)return res.status(400).json({message:'Enter a Wi-Fi ID and password within their length limits'});
  const result=await db.from('event_wifi').upsert({id:2,ssid,password,event_id:event.id},{onConflict:'id'});
  if(result.error)return res.status(503).json({message:'Run migration 020 to enable VentureX Wi-Fi settings.'});
  res.json({ssid,password,demo:false,canSave:true});
}catch(error){next(error);}});

const VX_TASKS=['d0260000-0000-4000-8000-000000000001','d0260000-0000-4000-8000-000000000002','d0260000-0000-4000-8000-000000000003'];
router.get('/challenges',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!['admin','volunteer'].includes(req.user.role)||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  const [timer,tasks,submissions]=await Promise.all([
    db.from('venturex_timer').select('*').eq('id',1).maybeSingle(),
    db.from('tasks').select('id,title,description,points,category').eq('event_id',event.id).in('id',VX_TASKS),
    db.from('winter_submissions').select('id,user_id,task_id,status,points,review_note,proof_text,created_at,participants(name,participant_id)').eq('event_id',event.id)
  ]);
  if(timer.error&&!['PGRST205','42P01'].includes(timer.error.code))throw timer.error;
  if(timer.error||['PGRST205','42P01','42703'].includes(tasks.error?.code)||['PGRST205','42P01','42703'].includes(submissions.error?.code))return res.status(503).json({message:'Run migration 020 to enable VentureX challenges.'});
  if(tasks.error)throw tasks.error;if(submissions.error)throw submissions.error;
  const rows=submissions.data||[];
  const leaders=Object.values(rows.filter(row=>row.status==='approved').reduce((acc,row)=>{
    const current=acc[row.user_id]||{id:row.user_id,name:(Array.isArray(row.participants)?row.participants[0]:row.participants)?.name||'Participant',points:0};
    current.points+=row.points||0;acc[row.user_id]=current;return acc;
  },{})).sort((a,b)=>b.points-a.points).map((row,i)=>({...row,rank:i+1}));
  res.json({
    timer:timer.data||{started_at:null,ends_at:null,finalized_at:null},
    serverNow:new Date().toISOString(),
    tasks:tasks.data||[],
    pending:rows.filter(row=>row.status==='pending'),
    leaderboard:leaders
  });
}catch(error){next(error);}});
router.post('/challenges/action',requireAuth,async(req,res,next)=>{try{
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!['admin','volunteer'].includes(req.user.role)||!(await allowed(req.user,event.id)))return res.status(403).json({message:'VentureX staff access required'});
  const {action,submission,note}=req.body;
  if(!['start','finalize','approved','rejected'].includes(action))return res.status(400).json({message:'Invalid action'});
  if(['start','finalize'].includes(action)&&req.user.role!=='admin')return res.status(403).json({message:'Administrator access required'});
  if(action==='start'){
    const timer=await db.from('venturex_timer').update({started_at:new Date().toISOString(),ends_at:new Date(Date.now()+24*60*60*1000).toISOString()}).eq('id',1).is('started_at',null).select('started_at,ends_at').maybeSingle();
    if(timer.error)throw timer.error;if(!timer.data)return res.status(409).json({message:'Event already started'});
    return res.json({message:'VentureX challenges started',timer:timer.data});
  }
  if(action==='finalize'){
    const pending=await db.from('winter_submissions').select('id',{count:'exact',head:true}).eq('event_id',event.id).eq('status','pending');
    if(pending.error)throw pending.error;if(pending.count)return res.status(409).json({message:'Review all pending proofs first'});
    const timer=await db.from('venturex_timer').update({finalized_at:new Date().toISOString()}).eq('id',1).select('finalized_at').maybeSingle();
    if(timer.error)throw timer.error;return res.json({message:'Results finalized'});
  }
  if(!UUID.test(submission||''))return res.status(400).json({message:'A valid submission is required'});
  if(action==='rejected'&&!String(note||'').trim())return res.status(400).json({message:'Add a reason for rejection.'});
  const task=await db.from('winter_submissions').select('task_id').eq('id',submission).eq('event_id',event.id).eq('status','pending').maybeSingle();
  if(task.error)throw task.error;if(!task.data)return res.status(409).json({message:'Proof already reviewed or missing'});
  const points=action==='approved'?((await db.from('tasks').select('points').eq('id',task.data.task_id).maybeSingle()).data?.points||0):0;
  const saved=await db.from('winter_submissions').update({status:action,review_note:String(note||'').slice(0,500)||null,verified_by:req.user.userId,verified_at:new Date().toISOString(),points}).eq('id',submission).eq('event_id',event.id).eq('status','pending').select('id,status,points').maybeSingle();
  if(saved.error)throw saved.error;if(!saved.data)return res.status(409).json({message:'Proof already reviewed or missing'});
  res.json({message:'Saved.',submission:saved.data});
}catch(error){next(error);}});

router.patch('/qr/:code/revoke',requireAuth,async(req,res,next)=>{try{
  if(!validBadge(req.params.code)||!['lost','revoked'].includes(req.body.status))return res.status(400).json({message:'Valid VentureX badge and revocation reason are required'});
  const event=await venturexEvent();
  if(!event)return res.status(503).json({message:'VentureX is not configured yet'});
  if(!(await administratorFor(req.user,event.id)))return res.status(403).json({message:'VentureX administrator access required'});
  const badge=await db.from('qr_badges').select('tag_id').eq('badge_number',req.params.code).eq('event_id',event.id).maybeSingle();
  if(badge.error)throw badge.error;if(!badge.data?.tag_id)return res.status(409).json({message:'Badge is not assigned'});
  const tag=await db.from('participant_tags').update({status:req.body.status,revoked_at:new Date().toISOString()}).eq('id',badge.data.tag_id).eq('event_id',event.id).eq('status','active').select('id,participant_id,status').maybeSingle();
  if(tag.error)throw tag.error;if(!tag.data)return res.status(409).json({message:'This badge is no longer active'});
  const cleared=await db.from('qr_badges').update({tag_id:null,assigned_at:null,assigned_by:null}).eq('badge_number',req.params.code).eq('event_id',event.id);
  if(cleared.error)throw cleared.error;
  res.json({message:req.body.status==='lost'?'Badge marked lost and ready to reissue':'Badge revoked',badgeId:req.params.code});
}catch(error){next(error);}});
module.exports=router;
