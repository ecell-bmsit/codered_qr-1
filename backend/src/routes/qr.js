const express=require('express');
const db=require('../db');
const {requireAuth,optionalUser}=require('../auth');
const {UUID,pair,safeUrl,connectionStatus,createToken,encryptToken,hashToken}=require('../nfc');
const {coderedEvent,requireCoderedAccess,staffAllowed,withEvent,runEventQuery,writeWithEvent}=require('../event');
const {resourceCheck,resourceState,actingVolunteerId,reissueReturnedBag}=require('./nfc');
const {mealBlock}=require('../mealAccess');
const {readVolunteerCards,rosterCardHolder,sharedVolunteerIdentity,validCoderedBadge}=require('../volunteerCards');
const {checkVolunteerResource,recordVolunteerResource}=require('./volunteerQr');
const router=express.Router();
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.param('number',(req,res,next,number)=>validCoderedBadge(number)?next():res.status(400).json({message:'Badge number must be CR26001-CR26250'}));
function printedNumber(value){return /^[0-9]{3}$/.test(value)?'CR26'+value:value;}
router.get('/',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const event=await coderedEvent();
  if(event?.id&&!(await staffAllowed(req.user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  const columns=event?.id?'badge_number,tag_id,assigned_at,event_id':'badge_number,tag_id,assigned_at';
  const badges=await readVolunteerCards(columns,fields=>withEvent(db.from('qr_badges').select(fields).order('badge_number'),event),{includeHolder:false});
  if(badges.error)throw badges.error;
  res.json({badges:(badges.data||[]).map(row=>({badge_number:printedNumber(row.badge_number),tag_id:row.tag_id,assigned_at:row.assigned_at,...(row.roster_volunteer_id?{roster_volunteer_id:row.roster_volunteer_id}:{})}))});
}catch(error){next(error);}});
router.get('/mine',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});
  if(req.user.eventKey==='venturex26')return res.status(403).json({message:'This badge belongs to CodeRed'});
  const event=await coderedEvent();
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id').eq('participant_id',req.user.userId).eq('status','active'),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return res.json({badge:null});
  let query=db.from('qr_badges').select('badge_number').eq('tag_id',tag.data.id);
  if(event?.id)query=query.eq('event_id',event.id);
  const badge=await query.maybeSingle();
  if(badge.error)throw badge.error;
  if(!badge.data)return res.json({badge:null});
  const badgeNumber=printedNumber(badge.data.badge_number);
  res.json({badge:{badgeNumber,path:`/qr/${badgeNumber}`}});
}catch(error){next(error);}});
async function findCoderedBadge(number,event){
  const columns=event?.id?'badge_number,tag_id,event_id':'badge_number,tag_id';
  const read=code=>readVolunteerCards(columns,fields=>withEvent(db.from('qr_badges').select(fields).eq('badge_number',code),event).maybeSingle());
  let result=await read(number);
  if(result.error)throw result.error;
  if(!result.data){
    const legacy=number.slice(4);
    result=await read(legacy);
    if(result.error)throw result.error;
  }
  return result.data;
}
function relatedRow(value){
  if(!value)return null;
  return Array.isArray(value)?value[0]||null:value;
}
const JOIN_COLUMNS='badge_number,tag_id,event_id,participant_tags(id,status,participant_id,public_token_hash,event_id,participants(id,name,username,bio,avatar_key,team_id,track,participant_id,github_profile,linkedin_url,portfolio_url,event_id))';
async function queryJoinedBadge(number,event){
  const read=code=>readVolunteerCards(JOIN_COLUMNS,fields=>withEvent(db.from('qr_badges').select(fields).eq('badge_number',code),event).maybeSingle());
  let result=await read(number);
  if(result.error)return result;
  if(!result.data){
    const legacy=number.slice(4);
    result=await read(legacy);
  }
  return result;
}
async function loadCoderedAssignment(number,event,{profile=false}={}){
  const joined=await queryJoinedBadge(number,event);
  if(!joined.error&&joined.data&&Object.prototype.hasOwnProperty.call(joined.data,'participant_tags')){
    const tag=relatedRow(joined.data.participant_tags);
    const participant=relatedRow(tag?.participants);
    return {badge:joined.data,tag,participant};
  }
  const badge=await findCoderedBadge(number,event);
  if(!badge)return null;
  if(!badge.tag_id)return {badge,tag:null,participant:null};
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select(profile?'id,status,participant_id,public_token_hash':'id,status,participant_id,public_token_hash').eq('id',badge.tag_id),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return {badge,tag:null,participant:null};
  const columns=profile
    ?(event?.id?'id,name,username,bio,avatar_key,team_id,track,participant_id,github_profile,linkedin_url,portfolio_url,event_id':'id,name,username,bio,avatar_key,team_id,track,participant_id,github_profile,linkedin_url,portfolio_url')
    :(event?.id?'id,name,team_id,participant_id,event_id':'id,name,team_id,participant_id');
  const participant=await withEvent(db.from('participants').select(columns).eq('id',tag.data.participant_id),event).maybeSingle();
  if(participant.error)throw participant.error;
  return {badge,tag:tag.data,participant:participant.data};
}
function assignmentInEvent(record,event){
  if(!record?.tag||!record.participant)return false;
  if(event?.id&&record.tag.event_id&&record.tag.event_id!==event.id)return false;
  if(event?.id&&record.participant.event_id&&record.participant.event_id!==event.id)return false;
  return true;
}

router.get('/:number',async(req,res,next)=>{try{
  const event=await coderedEvent();
  const record=await loadCoderedAssignment(req.params.number,event);
  if(!record)return res.status(404).json({message:'Badge not found'});
  const holder=rosterCardHolder(record.badge);
  if(holder){
    const user=await optionalUser(req);
    if(!user||user.eventKey==='venturex26'||!['admin','volunteer'].includes(user.role)||!event?.id||!(await staffAllowed(user,event.id)))return res.json({status:'staff_only'});
    return res.json({status:'volunteer_assigned',badgeNumber:req.params.number,volunteer:sharedVolunteerIdentity(req.params.number,holder)});
  }
  if(!record.badge.tag_id)return res.json({status:'unassigned'});
  const user=await optionalUser(req);
  if(!user)return res.json({status:'login_required'});
  if(user.eventKey==='venturex26')return res.status(403).json({message:'This badge belongs to CodeRed'});
  if(event?.id&&['admin','volunteer'].includes(user.role)&&!(await staffAllowed(user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  if(!record.tag||record.tag.status!=='active')return res.status(410).json({message:'This badge is inactive. Contact the registration desk.'});
  if(!assignmentInEvent(record,event))return res.status(409).json({message:'Badge assignment does not match CodeRed'});
  res.json({status:'assigned',badgeNumber:req.params.number,path:user.role==='volunteer'?`/volunteer/badge/${req.params.number}`:`/qr/${req.params.number}`,participant:{name:record.participant.name,participantId:record.participant.participant_id,teamId:record.participant.team_id}});
}catch(error){next(error);}});

async function assignedCoderedViewer(req,res,{staff=false,profile=false,allowVolunteer=false}={}){
  if(staff&&!['volunteer','admin'].includes(req.user.role)){
    res.status(403).json({message:'Staff access required'});
    return null;
  }
  if(req.user.eventKey==='venturex26'){
    res.status(403).json({message:'This badge belongs to CodeRed'});
    return null;
  }
  const event=await coderedEvent();
  const staffCheck=event?.id&&['admin','volunteer'].includes(req.user.role)?staffAllowed(req.user,event.id):Promise.resolve(true);
  const [allowed,record]=await Promise.all([staffCheck,loadCoderedAssignment(req.params.number,event,{profile})]);
  if(!allowed){
    res.status(403).json({message:'This staff account is not assigned to CodeRed'});
    return null;
  }
  if(!record){
    res.status(404).json({message:'Badge not found'});
    return null;
  }
  const holder=allowVolunteer&&rosterCardHolder(record.badge);
  if(holder)return {event,volunteer:sharedVolunteerIdentity(req.params.number,holder)};
  if(!record.badge.tag_id){
    res.status(409).json({message:'This QR badge is not assigned yet.'});
    return null;
  }
  if(!record.tag||record.tag.status!=='active'){
    res.status(410).json({message:'This badge is inactive. Contact the registration desk.'});
    return null;
  }
  if(!assignmentInEvent(record,event)){
    res.status(409).json({message:'Badge assignment does not match CodeRed'});
    return null;
  }
  return {event,badge:record.badge,tag:record.tag,participant:record.participant};
}
async function assignedCoderedDesk(req,res){
  return assignedCoderedViewer(req,res,{staff:true});
}

router.get('/:number/profile',requireAuth,async(req,res,next)=>{try{
  const desk=await assignedCoderedViewer(req,res,{profile:true});
  if(!desk)return;
  const p=desk.participant;
  const resources=req.user.role==='volunteer'?await resourceState(p):[];
  let friendStatus='none';
  if(req.user.role==='participant'&&req.user.userId!==p.id){
    const ids=pair(req.user.userId,p.id);
    const row=await runEventQuery(desk.event,scope=>withEvent(db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high),scope).maybeSingle());
    if(row.error)throw row.error;
    friendStatus=connectionStatus(row.data,req.user.userId);
  }
  res.json({authenticated:true,viewerRole:req.user.role,isSelf:req.user.role==='participant'&&req.user.userId===p.id,friendStatus,badgeNumber:req.params.number,participant:{name:p.name,username:p.username,bio:p.bio,avatarKey:p.avatar_key,teamId:p.team_id,track:p.track,participantId:p.participant_id,github:safeUrl(p.github_profile),linkedin:safeUrl(p.linkedin_url),portfolio:safeUrl(p.portfolio_url)},resources});
}catch(error){next(error);}});

router.get('/:number/desk',requireAuth,async(req,res,next)=>{try{
  const desk=await assignedCoderedDesk(req,res);
  if(!desk)return;
  const resources=await resourceState(desk.participant);
  res.json({badgeNumber:req.params.number,participant:{name:desk.participant.name,participantId:desk.participant.participant_id,teamId:desk.participant.team_id},resources});
}catch(error){next(error);}});

router.post('/:number/connect',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});
  const requestId=req.body?.requestId;
  if(!UUID.test(requestId||''))return res.status(400).json({message:'A valid request ID is required'});
  const desk=await assignedCoderedViewer(req,res);
  if(!desk)return;
  if(desk.participant.id===req.user.userId)return res.status(400).json({message:'You cannot connect with your own badge'});
  const prior=await runEventQuery(desk.event,scope=>withEvent(db.from('nfc_events').select('metadata').eq('request_id',requestId),scope).maybeSingle());
  if(prior.error)throw prior.error;
  if(prior.data)return res.json({message:'Connection already recorded',duplicate:true,...prior.data.metadata});
  const ids=pair(req.user.userId,desk.participant.id);
  const tap=ids.actorIsLow?'low_tapped_high_at':'high_tapped_low_at';
  const existing=await runEventQuery(desk.event,scope=>withEvent(db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high),scope).maybeSingle());
  if(existing.error)throw existing.error;
  const payload=existing.data?{...existing.data,[tap]:existing.data[tap]||new Date().toISOString()}:{participant_low_id:ids.low,participant_high_id:ids.high,[tap]:new Date().toISOString()};
  const saved=await writeWithEvent(desk.event,fields=>db.from('participant_connections').upsert({...payload,...fields}).select().single());
  if(saved.error)throw saved.error;
  const mutual=Boolean(saved.data.low_tapped_high_at&&saved.data.high_tapped_low_at);
  const event=await writeWithEvent(desk.event,fields=>db.from('nfc_events').insert({tag_id:desk.tag.id,actor_id:req.user.userId,actor_role:'participant',event_type:'profile_connected',request_id:requestId,metadata:{mutual},...fields}));
  if(event.error&&event.error.code!=='23505')throw event.error;
  res.json({message:mutual?'You are now friends!':'Friend request sent',mutual,status:mutual?'friends':'sent'});
}catch(error){next(error);}});

router.get('/:number/check',requireAuth,async(req,res,next)=>{try{
  const resourceId=String(req.query.resourceId||'');
  if(!UUID.test(resourceId))return res.status(400).json({message:'A resource is required'});
  const desk=await assignedCoderedViewer(req,res,{staff:true,allowVolunteer:true});
  if(desk?.volunteer)return checkVolunteerResource(req,res,desk.event,desk.volunteer);
  if(!desk)return;
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),desk.event).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  const checked=await resourceCheck(desk.participant,resource.data);
  res.json({badgeNumber:req.params.number,participant:{name:desk.participant.name,participantId:desk.participant.participant_id,teamId:desk.participant.team_id},resource:checked});
}catch(error){next(error);}});

router.post('/:number/action',requireAuth,async(req,res,next)=>{try{
  const {resourceId,action,requestId}=req.body||{};
  if(!UUID.test(resourceId||'')||!['claim','return'].includes(action)||!UUID.test(requestId||''))return res.status(400).json({message:'Valid resource, action, and request ID are required'});
  const desk=await assignedCoderedViewer(req,res,{staff:true,allowVolunteer:true});
  if(desk?.volunteer)return recordVolunteerResource(req,res,desk.event,desk.volunteer);
  if(!desk)return;
  if(desk.event?.id){
    const resource=await db.from('resources').select('id,name').eq('id',resourceId).eq('event_id',desk.event.id).maybeSingle();
    if(resource.error)throw resource.error;
    if(!resource.data)return res.status(404).json({message:'CodeRed resource not found'});
    const blocked=action==='claim'?mealBlock(resource.data,desk.participant):null;
    if(blocked)return res.status(403).json({message:blocked});
  }
  const volunteerId=await actingVolunteerId(req.user);
  const rpc=desk.event?.id
    ?await db.rpc('process_event_resource_action',{p_event_id:desk.event.id,p_tag_hash:desk.tag.public_token_hash,p_resource_id:resourceId,p_volunteer_id:volunteerId,p_action:action,p_request_id:requestId})
    :await db.rpc('process_nfc_resource_action',{p_tag_hash:desk.tag.public_token_hash,p_resource_id:resourceId,p_volunteer_id:volunteerId,p_action:action,p_request_id:requestId});
  let {data,error}=rpc;
  if(error&&action==='claim'&&String(error.message||'').includes('Claim limit reached')){
    const retried=await reissueReturnedBag({participant:desk.participant,tagId:desk.tag.id,resourceId,volunteerId,requestId,event:desk.event});
    if(retried?.data){data=retried.data;error=null;}
    else if(retried?.blocked)return res.status(409).json({message:retried.blocked});
  }
  if(error){
    if(error.message.includes('transactions_user_id_fkey')||error.message.includes('transactions_volunteer_id_fkey'))return res.status(503).json({message:'Resource tracking setup is incomplete. Apply database migration 005.'});
    const known=['Badge is inactive','Badge is not active in this event','Resource not found','Resource is not in this event','Volunteer is not assigned to this event','Claim limit reached','Resource out of stock','No active claim to return'];
    const message=known.find(item=>error.message.includes(item))||'Could not record this resource action';
    return res.status(message==='Badge is inactive'||message==='Badge is not active in this event'?410:409).json({message});
  }
  res.json({message:data.duplicate?'This action was already recorded':`${data.resourceName} ${action==='claim'?'issued':'returned'} for ${data.participantName}.`,result:data});
}catch(error){next(error);}});

async function activeTagId(participantId,event){
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id').eq('participant_id',participantId).eq('status','active'),scope).maybeSingle());
  if(tag.error)throw tag.error;
  return tag.data?.id||null;
}
async function ensureTagId(participantId,event){
  const current=await activeTagId(participantId,event);
  if(current)return current;
  const token=createToken();
  const created=await writeWithEvent(event,fields=>db.from('participant_tags').insert({participant_id:participantId,public_token_hash:hashToken(token),public_token_ciphertext:encryptToken(token),token_hint:token.slice(-8),assigned_by:participantId,assigned_by_role:'participant',...fields}).select('id').single());
  // A second request may have created this participant's tag at the same moment.
  if(created.error?.code==='23505')return activeTagId(participantId,event);
  if(created.error)throw created.error;
  return created.data.id;
}
async function badgeForTag(tagId,event){
  const linked=await withEvent(db.from('qr_badges').select('badge_number').eq('tag_id',tagId),event).maybeSingle();
  if(linked.error)throw linked.error;
  return linked.data?printedNumber(linked.data.badge_number):null;
}

// Onboarding: a participant scans any free badge from their team's packet and it becomes theirs.
// The update only matches a free badge and tag_id is unique, so simultaneous scans cannot share one.
router.post('/:number/claim',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});
  const event=await requireCoderedAccess(req,res);
  if(!event)return;
  const number=req.params.number;
  const done=()=>res.json({message:`${number} is now linked to your profile.`,badge:{badgeNumber:number,path:`/qr/${number}`}});
  const alreadyLinked=mine=>mine===number?done():res.status(409).json({message:`Your profile is already linked to ${mine}. Ask an organizer if you need to change it.`});
  const printed=await findCoderedBadge(number,event);
  if(!printed)return res.status(404).json({message:'Badge not found'});
  const taken=()=>res.status(409).json({message:`${number} is already linked to someone else. Scan another QR from your team’s packet.`});
  if(printed.roster_volunteer_id)return taken();
  const tagId=await ensureTagId(req.user.userId,event);
  if(!tagId)return res.status(409).json({message:'Could not prepare your badge. Scan again.'});
  const mine=await badgeForTag(tagId,event);
  if(mine)return alreadyLinked(mine);
  if(printed.tag_id)return taken();
  const result=await withEvent(db.from('qr_badges').update({tag_id:tagId,assigned_at:new Date().toISOString(),assigned_by:req.user.userId}).eq('badge_number',printed.badge_number).is('tag_id',null),event).select('badge_number').maybeSingle();
  if(result.error&&result.error.code!=='23505'&&result.error.code!=='23514')throw result.error;
  if(result.data)return done();
  const now=await badgeForTag(tagId,event);
  return now?alreadyLinked(now):taken();
}catch(error){next(error);}});

// Frees a badge scanned by mistake. The participant and their claim history are unchanged.
router.patch('/:number/unlink',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const event=await requireCoderedAccess(req,res);
  if(!event)return;
  const badge=await findCoderedBadge(req.params.number,event);
  if(!badge)return res.status(404).json({message:'Badge not found'});
  if(!badge.tag_id)return res.status(409).json({message:'Badge is not linked'});
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('status').eq('id',badge.tag_id),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(tag.data&&tag.data.status!=='active')return res.status(409).json({message:'This badge was marked lost, so its number cannot be reused.'});
  const result=await withEvent(db.from('qr_badges').update({tag_id:null,assigned_at:null,assigned_by:null}).eq('badge_number',badge.badge_number).eq('tag_id',badge.tag_id),event).select('badge_number').maybeSingle();
  if(result.error)throw result.error;
  if(!result.data)return res.status(409).json({message:'This badge changed. Refresh and try again.'});
  res.json({message:`${req.params.number} is unlinked and can be scanned again.`,badgeNumber:req.params.number});
}catch(error){next(error);}});

// Issue the participant's identity through /api/badges/issue first, then bind its tag ID.
// Printed numbers cannot be silently reassigned; lost badges retain their revoked identity.
router.put('/:number/assignment',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const {tagId}=req.body;
  if(!UUID.test(tagId||''))return res.status(400).json({message:'A valid tag ID is required'});
  const event=await coderedEvent();
  if(event?.id&&!(await staffAllowed(req.user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id,participant_id').eq('id',tagId).eq('status','active'),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return res.status(409).json({message:'Issue an active participant badge first'});
  if(event?.id){
    const participant=await db.from('participants').select('id').eq('id',tag.data.participant_id).eq('event_id',event.id).maybeSingle();
    if(participant.error&&participant.error.code!=='42703')throw participant.error;
    if(participant.error?.code==='42703'){
      const fallback=await db.from('participants').select('id').eq('id',tag.data.participant_id).maybeSingle();
      if(fallback.error)throw fallback.error;
      if(!fallback.data)return res.status(409).json({message:'Participant is not registered for CodeRed'});
    }else if(!participant.data)return res.status(409).json({message:'Participant is not registered for CodeRed'});
  }
  const printed=await findCoderedBadge(req.params.number,event);
  if(!printed)return res.status(404).json({message:'Badge not found'});
  if(printed.roster_volunteer_id)return res.status(409).json({message:'This badge is assigned to a volunteer'});
  let assignment=db.from('qr_badges').update({tag_id:tagId,assigned_at:new Date().toISOString(),assigned_by:req.user.userId}).eq('badge_number',printed.badge_number).is('tag_id',null);
  if(event?.id)assignment=assignment.eq('event_id',event.id);
  const result=await assignment.select('badge_number').maybeSingle();
  if(result.error?.code==='23505')return res.status(409).json({message:'This participant badge already has a printed number'});
  if(result.error?.code==='23514')return res.status(409).json({message:'Badge unavailable or already assigned'});
  if(result.error)throw result.error;
  if(!result.data){
    let existingQuery=db.from('qr_badges').select('tag_id').eq('badge_number',printed.badge_number);
    if(event?.id)existingQuery=existingQuery.eq('event_id',event.id);
    const existing=await existingQuery.maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data?.tag_id===tagId)return res.json({assigned:true,badgeNumber:req.params.number});
    return res.status(409).json({message:'Badge unavailable or already assigned'});
  }
  res.json({assigned:true,badgeNumber:req.params.number});
}catch(error){next(error);}});

// Lost CodeRed printed badges keep their number bound to the revoked identity.
router.patch('/:number/revoke',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  if(!['lost','revoked'].includes(req.body?.status))return res.status(400).json({message:'A lost or revoked status is required'});
  const event=await coderedEvent();
  if(event?.id&&!(await staffAllowed(req.user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  const badge=await findCoderedBadge(req.params.number,event);
  if(!badge)return res.status(404).json({message:'Badge not found'});
  if(!badge.tag_id)return res.status(409).json({message:'Badge is not assigned'});
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').update({status:req.body.status,revoked_at:new Date().toISOString()}).eq('id',badge.tag_id).eq('status','active'),scope).select('id,participant_id,status').maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return res.status(409).json({message:'This badge is no longer active'});
  res.json({message:req.body.status==='lost'?'Badge marked lost. This printed number stays bound to the inactive identity.':'Badge revoked',badgeNumber:req.params.number});
}catch(error){next(error);}});
module.exports=router;
Object.assign(module.exports,{ensureTagId,badgeForTag});
