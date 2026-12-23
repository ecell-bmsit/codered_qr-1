const express=require('express');
const db=require('../db');
const config=require('../config');
const {requireAuth}=require('../auth');
const {TOKEN,UUID,createToken,encryptToken,hashToken,decryptToken}=require('../nfc');
const {attachCoderedEvent,withEvent,runEventQuery,writeWithEvent}=require('../event');
const router=express.Router();
router.use(requireAuth,(req,res,next)=>['volunteer','admin'].includes(req.user.role)?next():res.status(403).json({message:'Volunteer access required'}));
router.use(attachCoderedEvent);

// Volunteers only ever see these participant fields; contact and demographic data stay admin-only.
const PARTICIPANT_COLUMNS='id,name,participant_id,team_id,team_role';
const TAG_COLUMNS='id,participant_id,token_hint,status,assigned_at,written_at,write_count,public_token_ciphertext';
const tagUrl=token=>`${config.publicAppUrl}/nfc/t/${token}`;
const person=p=>({id:p.id,name:p.name,participantId:p.participant_id,teamId:p.team_id,teamRole:p.team_role});
const tagState=tag=>!tag?'not_issued':tag.status!=='active'?tag.status:tag.written_at?'written':'issued';
function tagDto(tag,{withUrl=false}={}){
  if(!tag)return null;
  return {id:tag.id,state:tagState(tag),tokenHint:tag.token_hint,assignedAt:tag.assigned_at,writtenAt:tag.written_at,writeCount:tag.write_count||0,...(withUrl?{url:tagUrl(decryptToken(tag.public_token_ciphertext))}:{})};
}
const byParticipantId=(a,b)=>String(a.participant_id).localeCompare(String(b.participant_id),undefined,{numeric:true});
function tokenFrom(value){
  const raw=String(value||'').trim();
  if(TOKEN.test(raw))return {token:raw,sameHost:true};
  try{
    const url=new URL(raw);
    const match=url.pathname.match(/^\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/);
    if(!match)return null;
    return {token:match[1],sameHost:url.origin===new URL(config.publicAppUrl).origin};
  }catch{return null;}
}
async function activeTag(participantId,event){
  const {data,error}=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select(TAG_COLUMNS).eq('participant_id',participantId).eq('status','active'),scope).maybeSingle());
  if(error)throw error;
  return data;
}
async function coderedTag(tagId,event){
  const tag=await runEventQuery(event,scope=>withEvent(db.from('participant_tags').select('id,participant_id,status').eq('id',tagId),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return null;
  const participant=await withEvent(db.from('participants').select('id').eq('id',tag.data.participant_id),event).maybeSingle();
  if(participant.error)throw participant.error;
  return participant.data?tag.data:null;
}

router.get('/station',async(req,res,next)=>{try{
  const [participants,tags]=await Promise.all([
    withEvent(db.from('participants').select(PARTICIPANT_COLUMNS),req.event).limit(2000),
    runEventQuery(req.event,scope=>withEvent(db.from('participant_tags').select('id,participant_id,token_hint,status,assigned_at,written_at,write_count').eq('status','active'),scope).limit(2000)),
  ]);
  if(participants.error)throw participants.error;
  if(tags.error)throw tags.error;
  const tagFor=new Map((tags.data||[]).map(tag=>[tag.participant_id,tag]));
  const teams=new Map();
  for(const p of [...(participants.data||[])].sort(byParticipantId)){
    const teamId=p.team_id||'No team';
    if(!teams.has(teamId))teams.set(teamId,{teamId,members:[]});
    teams.get(teamId).members.push({...person(p),tag:tagDto(tagFor.get(p.id))});
  }
  for(const team of teams.values())team.members.sort((a,b)=>(b.teamRole==='leader')-(a.teamRole==='leader'));
  const members=[...teams.values()].flatMap(team=>team.members);
  res.set('Cache-Control','no-store').json({
    publicAppUrl:config.publicAppUrl,
    totals:{participants:members.length,issued:members.filter(m=>m.tag).length,written:members.filter(m=>m.tag?.state==='written').length},
    teams:[...teams.values()],
  });
}catch(error){next(error);}});

router.get('/registry',async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const [participants,tags]=await Promise.all([
    withEvent(db.from('participants').select(PARTICIPANT_COLUMNS),req.event).limit(2000),
    runEventQuery(req.event,scope=>withEvent(db.from('participant_tags').select(TAG_COLUMNS).eq('status','active'),scope).limit(2000)),
  ]);
  if(participants.error)throw participants.error;
  if(tags.error)throw tags.error;
  const tagFor=new Map((tags.data||[]).map(tag=>[tag.participant_id,tag]));
  const teams=new Map();
  for(const p of [...(participants.data||[])].sort(byParticipantId)){
    const tag=tagFor.get(p.id);
    if(!tag)continue;
    let dto;
    try{dto=tagDto(tag,{withUrl:true});}catch{dto={...tagDto(tag),url:null};}
    const teamId=p.team_id||'No team';
    if(!teams.has(teamId))teams.set(teamId,{teamId,members:[]});
    teams.get(teamId).members.push({...person(p),tag:dto});
  }
  for(const team of teams.values())team.members.sort((a,b)=>(b.teamRole==='leader')-(a.teamRole==='leader'));
  res.set('Cache-Control','no-store').json({teams:[...teams.values()].sort((a,b)=>String(a.teamId).localeCompare(String(b.teamId),undefined,{numeric:true}))});
}catch(error){next(error);}});

router.post('/issue',async(req,res,next)=>{try{
  const participantId=req.body.participantId;
  if(!UUID.test(participantId||''))return res.status(400).json({message:'A valid participant ID is required'});
  const participant=await withEvent(db.from('participants').select(PARTICIPANT_COLUMNS).eq('id',participantId),req.event).maybeSingle();
  if(participant.error)throw participant.error;
  if(!participant.data)return res.status(404).json({message:'Participant not found'});
  let tag=await activeTag(participantId,req.event);
  let created=false;
  if(!tag){
    const token=createToken();
    const inserted=await writeWithEvent(req.event,fields=>db.from('participant_tags').insert({participant_id:participantId,public_token_hash:hashToken(token),public_token_ciphertext:encryptToken(token),token_hint:token.slice(-8),assigned_by:req.user.userId,assigned_by_role:req.user.role,...fields}).select(TAG_COLUMNS).single());
    // A second volunteer may have issued this participant's tag at the same moment.
    if(inserted.error?.code==='23505')tag=await activeTag(participantId,req.event);
    else if(inserted.error)throw inserted.error;
    else{tag=inserted.data;created=true;}
  }
  res.status(created?201:200).json({created,participant:person(participant.data),tag:tagDto(tag,{withUrl:true})});
}catch(error){if(/authenticate data|encrypted NFC/i.test(error.message))return res.status(500).json({message:'This tag link cannot be recovered because the encryption key changed. Use Mark lost and reissue.'});next(error);}});

router.post('/:tagId/written',async(req,res,next)=>{try{
  const {requestId}=req.body;
  if(!UUID.test(req.params.tagId)||!UUID.test(requestId||''))return res.status(400).json({message:'A valid tag and request ID are required'});
  if(!(await coderedTag(req.params.tagId,req.event)))return res.status(404).json({message:'Tag not found'});
  const {data,error}=await db.rpc('record_tag_written',{p_tag_id:req.params.tagId,p_actor_id:req.user.userId,p_actor_role:req.user.role,p_request_id:requestId});
  if(error){if(error.message.includes('Tag is not active'))return res.status(410).json({message:'This tag was replaced. Write the participant\'s current tag instead.'});throw error;}
  res.json({message:data.duplicate?'Write already recorded':'Tag written',...data});
}catch(error){next(error);}});

// A physical tag was overwritten with someone else's link, so its previous owner needs a new write.
router.post('/:tagId/overwritten',async(req,res,next)=>{try{
  if(!UUID.test(req.params.tagId))return res.status(400).json({message:'A valid tag is required'});
  if(!(await coderedTag(req.params.tagId,req.event)))return res.status(404).json({message:'Tag not found'});
  let update=db.from('participant_tags').update({written_at:null}).eq('id',req.params.tagId).eq('status','active');
  if(req.event?.id)update=update.eq('event_id',req.event.id);
  let {error}=await update;
  if(error?.code==='42703')({error}=await db.from('participant_tags').update({written_at:null}).eq('id',req.params.tagId).eq('status','active'));
  if(error)throw error;
  res.json({message:'Previous owner marked as needing a new tag'});
}catch(error){next(error);}});

router.post('/:tagId/reissue',async(req,res,next)=>{try{
  if(!UUID.test(req.params.tagId))return res.status(400).json({message:'A valid tag is required'});
  if(!(await coderedTag(req.params.tagId,req.event)))return res.status(404).json({message:'Tag not found'});
  const token=createToken();
  const {data,error}=await db.rpc('reissue_participant_tag',{p_tag_id:req.params.tagId,p_token_hash:hashToken(token),p_token_ciphertext:encryptToken(token),p_token_hint:token.slice(-8),p_actor_id:req.user.userId,p_actor_role:req.user.role});
  if(error){if(error.message.includes('Tag is not active'))return res.status(409).json({message:'This tag is no longer active. Refresh the station.'});throw error;}
  res.status(201).json({message:'Old tag deactivated. Write the new link to a fresh tag.',tag:{id:data.id,state:'issued',tokenHint:data.tokenHint,assignedAt:data.assignedAt,writtenAt:null,writeCount:0,url:tagUrl(token)}});
}catch(error){next(error);}});

router.get('/resolve',async(req,res,next)=>{try{
  const parsed=tokenFrom(req.query.url);
  if(!parsed)return res.json({match:false,message:'Not a CodeRed badge link'});
  const tag=await runEventQuery(req.event,scope=>withEvent(db.from('participant_tags').select('id,participant_id,status,written_at').eq('public_token_hash',hashToken(parsed.token)),scope).maybeSingle());
  if(tag.error)throw tag.error;
  if(!tag.data)return res.json({match:false,sameHost:parsed.sameHost,message:'This badge link is not recognised'});
  const participant=await withEvent(db.from('participants').select(PARTICIPANT_COLUMNS).eq('id',tag.data.participant_id),req.event).maybeSingle();
  if(participant.error)throw participant.error;
  res.json({match:true,sameHost:parsed.sameHost,tag:{id:tag.data.id,state:tagState(tag.data)},participant:participant.data?person(participant.data):null});
}catch(error){next(error);}});

module.exports=router;
