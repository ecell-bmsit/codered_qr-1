const express=require('express');
const db=require('../db');
const config=require('../config');
const {requireAuth,forgetParticipant,cookieOptions}=require('../auth');
const {handleFromName,ensureHandle}=require('../handle');
const {getSubmissionsOpen,checkRepository}=require('../submissions');
const {attachCoderedEvent,withEvent}=require('../event');
const router=express.Router();
router.use(requireAuth,(req,res,next)=>req.user.role==='participant'?next():res.status(403).json({message:'Participant access required'}));
router.use(attachCoderedEvent);
const fields='id,name,email,participant_id,team_id,track,hall,seat_number,username,bio,github_profile,linkedin_url,portfolio_url,avatar_key,onboarding_completed';
function expiredProfile(req,res){
  forgetParticipant(req.user.userId);
  res.clearCookie('token',cookieOptions());
  return res.status(401).json({message:'Participant record unavailable. Sign in again with a fresh code.'});
}
router.get('/me',async(req,res,next)=>{try{const {data,error}=await withEvent(db.from('participants').select(fields).eq('id',req.user.userId),req.event).maybeSingle();if(error)throw error;if(!data)return expiredProfile(req,res);res.json({participant:await ensureHandle(data,fields,req.event?.id)});}catch(error){next(error);}});
router.get('/event',async(req,res,next)=>{try{const {data,error}=await withEvent(db.from('participants').select('participant_id,team_id,track,hall,seat_number').eq('id',req.user.userId),req.event).maybeSingle();if(error)throw error;if(!data)return expiredProfile(req,res);res.json({assignment:{participantId:data.participant_id,teamId:data.team_id,track:data.track,hall:data.hall,seatNumber:data.seat_number},schedule:config.eventSchedule});}catch(error){next(error);}});
router.patch('/me',async(req,res,next)=>{try{const allowed=['bio','github_profile','linkedin_url','portfolio_url','avatar_key'];const changes=Object.fromEntries(allowed.filter(k=>Object.hasOwn(req.body,k)).map(k=>[k,typeof req.body[k]==='string'?req.body[k].trim()||null:req.body[k]]));if(!Object.keys(changes).length&&req.body.village_theme===undefined)return res.status(400).json({message:'No supported profile fields provided'});
  const theme=req.body.village_theme;
  if(theme!==undefined&&!['dune','doom','default'].includes(theme)){
    return res.status(400).json({message:'Choose Dune, Doom or Default.'});
  }
  const limits={name:100,bio:180,github_profile:500,linkedin_url:500,portfolio_url:500,avatar_key:40};
  for(const [field,limit] of Object.entries(limits)){
    const value=changes[field];
    if(value!=null&&(typeof value!=='string'||[...value].length>limit)){
      return res.status(400).json({message:field.replaceAll('_',' ')+' must be at most '+limit+' characters'});
    }
  }
  if(changes.name!=null&&(typeof changes.name!=='string'||changes.name.length<2))return res.status(400).json({message:'Name must be 2–100 characters'});
  for(const key of ['github_profile','linkedin_url','portfolio_url'])if(changes[key]&&!isUrl(changes[key]))return res.status(400).json({message:`${key} must be a valid http(s) URL`});const current=await withEvent(db.from('participants').select('name,username,github_profile,linkedin_url,portfolio_url,onboarding_completed').eq('id',req.user.userId),req.event).maybeSingle();if(current.error)throw current.error;if(!current.data)return expiredProfile(req,res);const merged={...current.data,...changes};const username=handleFromName(merged.name);if(!username)return res.status(400).json({message:'Enter your name so a handle can be created'});changes.username=username;if(!current.data.onboarding_completed&&(!merged.name||merged.name.length<2))return res.status(400).json({message:'A name is required to finish onboarding'});
  if(current.data.onboarding_completed){
    if(theme!==undefined)return res.status(409).json({message:'Your village was locked during onboarding.'});
  }else{
    changes.village_theme=theme??'default';
    changes.onboarding_completed=true;
  }
  const {data,error}=await withEvent(db.from('participants').update(changes).eq('id',req.user.userId),req.event).select(fields).maybeSingle();if(error?.code==='P0001'&&error.message==='Village selection is permanent'){
    return res.status(409).json({message:'Your village was already selected. Refresh to continue.'});
  }
  if(error?.code==='23505')return res.status(409).json({message:'That handle is already used by another player'});if(error)throw error;
  if(!data){
    const check=await withEvent(db.from('participants').select('id').eq('id',req.user.userId),req.event).maybeSingle();
    if(check.error)throw check.error;
    if(!check.data)return expiredProfile(req,res);
    console.warn('Profile update returned no row for an existing participant');
    return res.status(409).json({message:'Your profile is visible but the update returned no record. Refresh and check your card. If unchanged, contact an admin.'});
  }
  res.json({participant:data});}catch(error){next(error);}});
function isUrl(value){try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}}
const MISSING_COLUMN='42703';
function repoLink(row){return (row?.github_link||row?.github_profile||'').trim()||null;}
function repoSelect(event,linkColumn){
  const base=linkColumn==='github_link'?'id,name,team_id,team_role,github_link':'id,name,team_id,team_role,github_profile';
  return event?.id?`${base},event_id`:base;
}
async function selectRepoRows(event,build){
  let result=await build(repoSelect(event,'github_link'));
  if(result.error?.code===MISSING_COLUMN)result=await build(repoSelect(event,'github_profile'));
  return result;
}
async function teamContext(userId,event){
  const me=await selectRepoRows(event,columns=>withEvent(db.from('participants').select(columns).eq('id',userId),event).maybeSingle());
  if(me.error)throw me.error;
  if(!me.data)throw Object.assign(new Error('Participant not found'),{status:404});
  const teamId=me.data.team_id?.trim()||null;
  let members=[me.data];
  if(teamId){
    const team=await selectRepoRows(event,columns=>withEvent(db.from('participants').select(columns).eq('team_id',me.data.team_id),event));
    if(team.error)throw team.error;
    members=team.data||[me.data];
  }
  const leader=members.find(m=>m.team_role==='leader');
  const isLeader=me.data.team_role==='leader'||(!teamId&&!leader);
  const githubLink=members.map(repoLink).find(Boolean)||null;
  return{teamId,isLeader,leaderName:leader?.name||null,githubLink};
}
async function saveRepoLink(ctx,event,canonical){
  const write=column=>{
    const changes={[column]:canonical};
    return ctx.teamId?withEvent(db.from('participants').update(changes).eq('team_id',ctx.teamId),event):withEvent(db.from('participants').update(changes).eq('id',ctx.userId),event);
  };
  let result=await write('github_link').select('id');
  if(result.error?.code===MISSING_COLUMN)result=await write('github_profile').select('id');
  return result;
}
router.get('/repository',async(req,res,next)=>{try{const [ctx,open]=await Promise.all([teamContext(req.user.userId,req.event),getSubmissionsOpen()]);res.json({githubLink:ctx.githubLink,submissionsOpen:open,isLeader:ctx.isLeader,teamName:ctx.teamId,leaderName:ctx.leaderName});}catch(error){next(error);}});
router.put('/repository',async(req,res,next)=>{try{
  if(!(await getSubmissionsOpen()))return res.status(423).json({message:'Project submissions are currently locked'});
  const ctx=await teamContext(req.user.userId,req.event);
  ctx.userId=req.user.userId;
  if(!ctx.isLeader)return res.status(403).json({message:'Only your team leader can submit the repository'+(ctx.leaderName?' ('+ctx.leaderName+')':'')});
  const check=await checkRepository(req.body.githubLink);
  if(!check.ok)return res.status(check.status).json({message:check.message});
  const result=await saveRepoLink(ctx,req.event,check.canonical);
  if(result.error)throw result.error;
  if(!result.data?.length)return res.status(404).json({message:'Participant not found'});
  res.json({message:'Project repository saved for your whole team',githubLink:check.canonical});
}catch(error){next(error);}});
module.exports=router;

