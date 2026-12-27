const express=require('express');
const db=require('../db');
const config=require('../config');
const {requireAuth,optionalUser}=require('../auth');
const {TOKEN,UUID,hashToken,decryptToken,pair,safeUrl,connectionStatus}=require('../nfc');
const {coderedEvent,withEvent,runEventQuery,writeWithEvent,staffAllowed}=require('../event');
const {mealBlock,withMealAccess}=require('../mealAccess');
const router=express.Router();

function isTeamScoped(resource){
  return resource.category==='accommodation'||String(resource.name||'').toLowerCase().includes('bag');
}
function claimLimit(resource){
  return resource.category==='coffee'||String(resource.name||'').toLowerCase().includes('coffee')?3:1;
}
function resourceEligibility(resource,claims,returns){
  const teamScoped=isTeamScoped(resource);
  const active=Math.max(0,claims-returns);
  const limit=claimLimit(resource);
  // Sleeping bags can be issued again after a return. Food and coffee stay lifetime-limited.
  const used=teamScoped?active:claims;
  return {...resource,claim_count:used,active_quantity:active,claim_limit:limit,can_issue:used<limit&&resource.distributed_quantity<resource.total_quantity,can_return:active>0,team_scoped:teamScoped};
}

async function resourceState(participant){
  const event=participant.event_id?{id:participant.event_id}:await coderedEvent();
  const [resources,team]=await Promise.all([
    withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity'),event).order('name'),
    participant.team_id?withEvent(db.from('participants').select('id').eq('team_id',participant.team_id),event):Promise.resolve({data:[{id:participant.id}]})
  ]);
  if(resources.error)throw resources.error;
  if(team.error)throw team.error;
  const participantIds=participant.team_id?(team.data||[]).map(p=>p.id):[participant.id];
  const transactions=await runEventQuery(event,scope=>withEvent(db.from('transactions').select('user_id,resource_id,action').in('user_id',participantIds).in('action',['claim','return']),scope));
  if(transactions.error)throw transactions.error;
  return (resources.data||[]).map(resource=>{
    const teamScoped=isTeamScoped(resource);
    const relevant=(transactions.data||[]).filter(t=>t.resource_id===resource.id&&(teamScoped||t.user_id===participant.id));
    const claims=relevant.filter(t=>t.action==='claim').length;
    const returns=relevant.filter(t=>t.action==='return').length;
    return withMealAccess(resourceEligibility(resource,claims,returns),participant);
  });
}

async function resourceCheck(participant,resource){
  const teamScoped=isTeamScoped(resource);
  const eventScope=participant.event_id?{id:participant.event_id}:await coderedEvent();
  let participantIds=[participant.id];
  if(teamScoped&&participant.team_id){
    const team=await withEvent(db.from('participants').select('id').eq('team_id',participant.team_id),eventScope);
    if(team.error)throw team.error;
    participantIds=(team.data||[]).map(p=>p.id);
  }
  const transactions=await runEventQuery(eventScope,scope=>withEvent(db.from('transactions').select('user_id,action').eq('resource_id',resource.id).in('user_id',participantIds).in('action',['claim','return']),scope));
  if(transactions.error)throw transactions.error;
  const relevant=(transactions.data||[]).filter(t=>teamScoped||t.user_id===participant.id);
  const claims=relevant.filter(t=>t.action==='claim').length;
  const returns=relevant.filter(t=>t.action==='return').length;
  return withMealAccess(resourceEligibility(resource,claims,returns),participant);
}

// Older database functions still count lifetime sleeping-bag claims. After a return,
// one teammate may take the bag again, and a second issue stays blocked while it is out.
async function reissueReturnedBag({participant,tagId,resourceId,volunteerId,requestId,event}){
  const scope=event?.id?event:(participant.event_id?{id:participant.event_id}:await coderedEvent());
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity'),scope).eq('id',resourceId).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data||!isTeamScoped(resource.data))return null;
  const checked=await resourceCheck({...participant,event_id:participant.event_id||scope?.id},resource.data);
  if(!checked.can_issue)return {blocked:checked.active_quantity>=checked.claim_limit?'This team already has a sleeping bag.':(resource.data.distributed_quantity>=resource.data.total_quantity?'Resource out of stock':'Cannot issue this item.')};
  const prior=await runEventQuery(scope,s=>withEvent(db.from('nfc_events').select('metadata').eq('request_id',requestId),s).maybeSingle());
  if(prior.error)throw prior.error;
  if(prior.data)return {data:{duplicate:true,participantName:participant.name,resourceName:resource.data.name,action:'claim',...(prior.data.metadata||{})}};
  const stock=await db.from('resources').update({distributed_quantity:resource.data.distributed_quantity+1}).eq('id',resourceId).eq('distributed_quantity',resource.data.distributed_quantity).select('id').maybeSingle();
  if(stock.error)throw stock.error;
  if(!stock.data)return {blocked:'Resource out of stock'};
  const claimed=await writeWithEvent(scope,fields=>db.from('transactions').insert({user_id:participant.id,resource_id:resourceId,volunteer_id:volunteerId,action:'claim',...fields}));
  if(claimed.error){
    await db.from('resources').update({distributed_quantity:resource.data.distributed_quantity}).eq('id',resourceId);
    throw claimed.error;
  }
  const logged=await writeWithEvent(scope,fields=>db.from('nfc_events').insert({tag_id:tagId,actor_id:volunteerId,actor_role:'volunteer',event_type:'resource_issued',resource_id:resourceId,request_id:requestId,metadata:{participantName:participant.name,resourceName:resource.data.name,action:'claim'},...fields}));
  if(logged.error&&logged.error.code!=='23505')throw logged.error;
  return {data:{participantName:participant.name,resourceName:resource.data.name,action:'claim',duplicate:false}};
}

router.get('/tags/:token',async(req,res,next)=>{try{
  if(!TOKEN.test(req.params.token))return res.status(400).json({message:'This badge link is invalid'});
  const user=await optionalUser(req);
  if(!user)return res.set('Cache-Control','no-store').json({authenticated:false});
  const event=await coderedEvent();
  const tagResult=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id,status,participant_id').eq('public_token_hash',hashToken(req.params.token)),scope).maybeSingle());
  if(tagResult.error)throw tagResult.error;const tag=tagResult.data;
  if(!tag)return res.status(404).json({message:'This badge is not recognized'});
  if(tag.status!=='active')return res.status(410).json({message:'This badge is inactive'});
  if(user.eventKey==='venturex26')return res.status(403).json({message:'This badge belongs to CodeRed'});
  if(event?.id&&['admin','volunteer'].includes(user.role)&&!(await staffAllowed(user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  const participantResult=await withEvent(db.from('participants').select(event?.id?'id,name,username,bio,avatar_key,team_id,track,participant_id,github_profile,linkedin_url,portfolio_url,event_id':'id,name,username,bio,avatar_key,team_id,track,participant_id,github_profile,linkedin_url,portfolio_url').eq('id',tag.participant_id),event).maybeSingle();
  if(participantResult.error)throw participantResult.error;const p=participantResult.data;
  if(!p)return res.status(404).json({message:'This badge is not assigned'});
  const resources=user.role==='volunteer'?await resourceState(p):[];
  let friendStatus='none';
  if(user.role==='participant'&&user.userId!==p.id){const ids=pair(user.userId,p.id);const row=await runEventQuery(event,scope=>withEvent(db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high),scope).maybeSingle());if(row.error)throw row.error;friendStatus=connectionStatus(row.data,user.userId);}
  res.set('Cache-Control','no-store').json({authenticated:true,viewerRole:user.role,isSelf:user?.role==='participant'&&user.userId===p.id,friendStatus,participant:{name:p.name,username:p.username,bio:p.bio,avatarKey:p.avatar_key,teamId:p.team_id,track:p.track,participantId:p.participant_id,github:safeUrl(p.github_profile),linkedin:safeUrl(p.linkedin_url),portfolio:safeUrl(p.portfolio_url)},resources});
}catch(error){next(error);}});

router.get('/tags/:token/check',requireAuth,async(req,res,next)=>{try{
  if(!['volunteer','admin'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});
  if(req.user.eventKey==='venturex26')return res.status(403).json({message:'This endpoint is not available for VentureX'});
  if(!TOKEN.test(req.params.token))return res.status(400).json({message:'This badge link is invalid'});
  const resourceId=String(req.query.resourceId||'');
  if(!UUID.test(resourceId))return res.status(400).json({message:'A resource is required'});
  const event=await coderedEvent();
  const [tagResult,resourceResult]=await Promise.all([
    runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id,status,participant_id').eq('public_token_hash',hashToken(req.params.token)),scope).maybeSingle()),
    runEventQuery(event,scope=>withEvent(db.from('resources').select(scope?.id?'id,name,category,total_quantity,distributed_quantity,event_id':'id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),scope).maybeSingle())
  ]);
  if(tagResult.error)throw tagResult.error;
  if(resourceResult.error)throw resourceResult.error;
  const tag=tagResult.data;
  if(!tag)return res.status(404).json({message:'This badge is not recognized'});
  if(tag.status!=='active')return res.status(410).json({message:'This badge is inactive'});
  if(!resourceResult.data)return res.status(404).json({message:'Resource not found'});
  if(event?.id&&!(await staffAllowed(req.user,event.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
  if(event?.id&&resourceResult.data.event_id&&resourceResult.data.event_id!==event.id)return res.status(404).json({message:'Resource not found'});
  const participantResult=await withEvent(db.from('participants').select(event?.id?'id,name,team_id,participant_id,event_id':'id,name,team_id,participant_id').eq('id',tag.participant_id),event).maybeSingle();
  if(participantResult.error)throw participantResult.error;
  const participant=participantResult.data;
  if(!participant)return res.status(404).json({message:'This badge is not assigned'});
  const resource=await resourceCheck(participant,resourceResult.data);
  res.set('Cache-Control','no-store').json({
    participant:{name:participant.name,participantId:participant.participant_id,teamId:participant.team_id},
    resource
  });
}catch(error){next(error);}});

router.get('/my-tag',requireAuth,async(req,res,next)=>{try{if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});if(req.user.eventKey==='venturex26')return res.status(403).json({message:'This endpoint is not available for VentureX'});const event=await coderedEvent();const {data,error}=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('public_token_ciphertext,token_hint,assigned_at').eq('participant_id',req.user.userId).eq('status','active'),scope).maybeSingle());if(error)throw error;if(!data)return res.json({tag:null});const token=decryptToken(data.public_token_ciphertext);res.json({tag:{url:`${config.publicAppUrl}/nfc/t/${token}`,tokenHint:data.token_hint,assignedAt:data.assigned_at}});}catch(error){next(error);}});

router.post('/connect',requireAuth,async(req,res,next)=>{try{if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});if(req.user.eventKey==='venturex26')return res.status(403).json({message:'This endpoint is not available for VentureX'});const {token,requestId}=req.body;if(!TOKEN.test(token||'')||!UUID.test(requestId||''))return res.status(400).json({message:'Valid badge token and request ID are required'});const scope=await coderedEvent();const prior=await runEventQuery(scope,event=>withEvent(db.from('nfc_events').select('metadata').eq('request_id',requestId),event).maybeSingle());if(prior.error)throw prior.error;if(prior.data)return res.json({message:'Connection already recorded',duplicate:true,...prior.data.metadata});const tagResult=await runEventQuery(scope,event=>withEvent(db.from('participant_tags').select('id,participant_id,status').eq('public_token_hash',hashToken(token)),event).maybeSingle());if(tagResult.error)throw tagResult.error;const tag=tagResult.data;if(!tag||tag.status!=='active')return res.status(410).json({message:'This badge is inactive'});if(tag.participant_id===req.user.userId)return res.status(400).json({message:'You cannot connect with your own badge'});if(scope?.id){const people=await db.from('participants').select('id').in('id',[req.user.userId,tag.participant_id]).eq('event_id',scope.id);if(people.error)throw people.error;if((people.data||[]).length!==2)return res.status(403).json({message:'Badge belongs to another event'});}const ids=pair(req.user.userId,tag.participant_id);const tap=ids.actorIsLow?'low_tapped_high_at':'high_tapped_low_at';const existing=await runEventQuery(scope,event=>withEvent(db.from('participant_connections').select('*').eq('participant_low_id',ids.low).eq('participant_high_id',ids.high),event).maybeSingle());if(existing.error)throw existing.error;const payload=existing.data?{...existing.data,[tap]:existing.data[tap]||new Date().toISOString()}:{participant_low_id:ids.low,participant_high_id:ids.high,[tap]:new Date().toISOString()};const saved=await writeWithEvent(scope,fields=>db.from('participant_connections').upsert({...payload,...fields}).select().single());if(saved.error)throw saved.error;const mutual=Boolean(saved.data.low_tapped_high_at&&saved.data.high_tapped_low_at);const event=await writeWithEvent(scope,fields=>db.from('nfc_events').insert({tag_id:tag.id,actor_id:req.user.userId,actor_role:'participant',event_type:'profile_connected',request_id:requestId,metadata:{mutual},...fields}));if(event.error&&event.error.code!=='23505')throw event.error;res.json({message:mutual?'You are now friends!':'Friend request sent',mutual,status:mutual?'friends':'sent'});}catch(error){next(error);}});

// Transactions reference the volunteers table, so admins issue through a volunteer row sharing their email.
const adminVolunteerIds=new Map();
async function actingVolunteerId(user){
  if(user.role==='volunteer')return user.userId;
  if(adminVolunteerIds.has(user.userId))return adminVolunteerIds.get(user.userId);
  const admin=await db.from('admins').select('name,email,password').eq('id',user.userId).maybeSingle();
  if(admin.error)throw admin.error;
  if(!admin.data)throw Object.assign(new Error('Admin account not found'),{status:404});
  let row=await db.from('volunteers').select('id').eq('email',admin.data.email).maybeSingle();
  if(row.error)throw row.error;
  if(!row.data){
    row=await db.from('volunteers').insert({name:admin.data.name,email:admin.data.email,password:admin.data.password}).select('id').single();
    if(row.error?.code==='23505')row=await db.from('volunteers').select('id').eq('email',admin.data.email).single();
    if(row.error)throw row.error;
  }
  const event=await coderedEvent();
  if(event?.id){
    const access=await db.from('staff_event_access').upsert({staff_id:row.data.id,staff_role:'volunteer',event_id:event.id},{onConflict:'staff_id,staff_role,event_id'});
    if(access.error&&!['42P01','PGRST205'].includes(access.error.code))throw access.error;
  }
  adminVolunteerIds.set(user.userId,row.data.id);
  return row.data.id;
}

router.post('/volunteer-action',requireAuth,async(req,res,next)=>{try{
  if(!['volunteer','admin'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});
  if(req.user.eventKey==='venturex26')return res.status(403).json({message:'This endpoint is not available for VentureX'});
  const {token,resourceId,action,requestId}=req.body;
  if(!TOKEN.test(token||'')||!UUID.test(resourceId||'')||!['claim','return'].includes(action)||!UUID.test(requestId||''))return res.status(400).json({message:'Invalid NFC action request'});
  const event=await db.from('events').select('id').eq('event_key','codered26').maybeSingle();
  if(event.error&&!['42P01','PGRST205'].includes(event.error.code))throw event.error;
  if(event.data){
    if(!(await staffAllowed(req.user,event.data.id)))return res.status(403).json({message:'This staff account is not assigned to CodeRed'});
    const resource=await db.from('resources').select('id,name').eq('id',resourceId).eq('event_id',event.data.id).maybeSingle();
    if(resource.error)throw resource.error;
    if(!resource.data)return res.status(404).json({message:'CodeRed resource not found'});
    const tag=await runEventQuery({id:event.data.id},scope=>withEvent(db.from('participant_tags').select('id,participant_id').eq('public_token_hash',hashToken(token)),scope).maybeSingle());
    if(tag.error)throw tag.error;
    if(!tag.data)return res.status(410).json({message:'Badge is inactive'});
    const participant=await db.from('participants').select('id,name,team_id,participant_id,event_id').eq('id',tag.data.participant_id).eq('event_id',event.data.id).maybeSingle();
    if(participant.error)throw participant.error;
    if(!participant.data)return res.status(403).json({message:'Badge belongs to another event'});
    const blocked=action==='claim'?mealBlock(resource.data,participant.data):null;
    if(blocked)return res.status(403).json({message:blocked});
  }
  const volunteerId=await actingVolunteerId(req.user);
  const rpc=event.data
    ?await db.rpc('process_event_resource_action',{p_event_id:event.data.id,p_tag_hash:hashToken(token),p_resource_id:resourceId,p_volunteer_id:volunteerId,p_action:action,p_request_id:requestId})
    :await db.rpc('process_nfc_resource_action',{p_tag_hash:hashToken(token),p_resource_id:resourceId,p_volunteer_id:volunteerId,p_action:action,p_request_id:requestId});
  // Printed QR assignment is required for VentureX. CodeRed NFC tags stay usable before a CR26 number is bound.
  const fallback=event.data&&rpc.error&&(['PGRST202','42883'].includes(rpc.error.code)||String(rpc.error.message||'').includes('Badge is not active in this event'))
    ?await db.rpc('process_nfc_resource_action',{p_tag_hash:hashToken(token),p_resource_id:resourceId,p_volunteer_id:volunteerId,p_action:action,p_request_id:requestId})
    :rpc;
  let {data,error}=fallback;
  if(error&&action==='claim'&&String(error.message||'').includes('Claim limit reached')&&event.data){
    const tag=await runEventQuery({id:event.data.id},scope=>withEvent(db.from('participant_tags').select('id,participant_id').eq('public_token_hash',hashToken(req.body.token)),scope).maybeSingle());
    if(tag.error)throw tag.error;
    const participant=tag.data?await db.from('participants').select('id,name,team_id,event_id').eq('id',tag.data.participant_id).maybeSingle():{data:null};
    if(participant.error)throw participant.error;
    if(tag.data&&participant.data){
      const retried=await reissueReturnedBag({participant:participant.data,tagId:tag.data.id,resourceId:req.body.resourceId,volunteerId,requestId:req.body.requestId,event:event.data});
      if(retried?.data){data=retried.data;error=null;}
      else if(retried?.blocked)return res.status(409).json({message:retried.blocked});
    }
  }
  if(error){if(error.message.includes('transactions_user_id_fkey')||error.message.includes('transactions_volunteer_id_fkey'))return res.status(503).json({message:'Resource tracking setup is incomplete. Apply database migration 005.'});const known=['Badge is inactive','Badge is not active in this event','Resource not found','Resource is not in this event','Volunteer is not assigned to this event','Claim limit reached','Resource out of stock','No active claim to return'];const message=known.find(item=>error.message.includes(item))||'Could not record this resource action';return res.status(message==='Badge is inactive'||message==='Badge is not active in this event'?410:409).json({message});}
  res.json({message:data.duplicate?'This action was already recorded':`${data.resourceName} ${action==='claim'?'issued':'returned'} for ${data.participantName}.`,result:data});
}catch(error){next(error);}});
module.exports=router;
module.exports.isTeamScoped=isTeamScoped;
module.exports.resourceCheck=resourceCheck;
module.exports.resourceState=resourceState;
module.exports.resourceEligibility=resourceEligibility;
module.exports.reissueReturnedBag=reissueReturnedBag;
module.exports.actingVolunteerId=actingVolunteerId;
