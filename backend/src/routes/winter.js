const express=require('express');
const db=require('../db');
const {requireAuth}=require('../auth');
const {rankPlayers}=require('../winterRanking');
const {attachCoderedEvent,coderedEvent,withEvent,runEventQuery,writeWithEvent}=require('../event');
const {
  TASK_IDS,
  TASKS_BY_ID,
  tasksForHouse,
  firstMissingPrerequisite,
  nextInHouse,
  toTaskRow,
  houseTasks,
} = require('../winterTasks');
const router=express.Router();
// Challenge proofs close at 11:30 AM IST on 29 December 2026, ahead of the event countdown. Reviews stay open.
const SUBMISSIONS_CLOSE_AT='2026-12-29T11:30:00+05:30';
const submissionsClosed=()=>Date.now()>=Date.parse(SUBMISSIONS_CLOSE_AT);
async function allResults(event){const data=[];for(let start=0;;start+=1000){const r=await runEventQuery(event,scope=>withEvent(db.from('winter_submissions').select('id,user_id,task_id,status,points,review_note,verified_at,created_at,participants(name,participant_id),tasks(title)'),scope).order('id').range(start,start+999));if(r.error)return r;data.push(...r.data);if(r.data.length<1000)return {data,error:null};}}
async function lockEndedEvent(event){
 if(!event?.ends_at||event.finalized_at||Date.now()<Date.parse(event.ends_at))return event;
 const locked=await db.from('winter_event').update({finalized_at:event.ends_at}).eq('id',1).is('finalized_at',null).select('*').maybeSingle();
 if(locked.error)throw locked.error;
 return locked.data||{...event,finalized_at:event.ends_at};
}
const NOTICE_BUCKET='winter-timer',NOTICE_OBJECT='notice.json',NOTICE_LIMIT=160;
const missingNoticeColumn=error=>error&&(['42703','PGRST204'].includes(error.code)||/notice_text|notice_until/.test(error.message||''));
function activeNotice(text,until,now=Date.now()){
 const message=String(text||'').trim();
 if(!message||!until||Date.parse(until)<=now)return null;
 return {text:message,until};
}
async function ensureNoticeBucket(){
 const created=await db.storage.createBucket(NOTICE_BUCKET,{public:false,fileSizeLimit:8192,allowedMimeTypes:['application/json']});
 if(created.error&&!/already exists|duplicate/i.test(created.error.message||''))throw created.error;
}
async function readStoredNotice(){
 try{
  const file=await db.storage.from(NOTICE_BUCKET).download(NOTICE_OBJECT);
  if(file.error){
   if(String(file.error.status??file.error.statusCode)==='404')return {notice:null};
   throw file.error;
  }
  const data=JSON.parse(await file.data.text());
  return {notice:activeNotice(data.text,data.until)};
 }catch(error){
  console.error('Could not read the timer notice from backup storage',error);
  return {notice:null,noticeWarning:'The timer message could not be loaded from backup storage.'};
 }
}
async function writeStoredNotice(text,until){
 await ensureNoticeBucket();
 const body=Buffer.from(JSON.stringify({text,until}));
 const saved=await db.storage.from(NOTICE_BUCKET).upload(NOTICE_OBJECT,body,{upsert:true,contentType:'application/json'});
 if(saved.error)throw saved.error;
}
async function loadNotice(event){
 if(event&&'notice_text' in event&&'notice_until' in event)return {notice:activeNotice(event.notice_text,event.notice_until)};
 return readStoredNotice();
}
async function saveNotice(text,until){
 const saved=await db.from('winter_event').update({notice_text:text,notice_until:until}).eq('id',1).select('id').maybeSingle();
 if(!saved.error){
  if(!saved.data)throw Object.assign(new Error('Could not save the timer message.'),{status:409});
  return;
 }
 if(!missingNoticeColumn(saved.error))throw saved.error;
 try{await writeStoredNotice(text,until);}
 catch(error){
  console.error('Could not save the timer notice to backup storage',error);
  throw Object.assign(new Error('Timer message storage is unavailable. Try again shortly.'),{code:'TIMER_NOTICE_UNAVAILABLE'});
 }
}
function publicEvent(event){
 if(!event)return event;
 const {notice_text,notice_until,...rest}=event;
 return rest;
}
// Public, read-only feed for the /timer display: no login needed.
router.get('/public',async(req,res,next)=>{try{
 const scope=await coderedEvent();
 const [event,results]=await Promise.all([db.from('winter_event').select('*').eq('id',1).single(),allResults(scope)]);
 for(const result of [event,results])if(result.error)throw result.error;
 const locked=await lockEndedEvent(event.data);
 const {notice}=await loadNotice(locked);
 res.set('Cache-Control','no-store').json({event:publicEvent(locked),notice,serverNow:new Date().toISOString(),recent:results.data.filter(r=>r.status==='approved').sort((a,b)=>b.verified_at.localeCompare(a.verified_at)).slice(0,20).map(r=>({id:r.id,name:(Array.isArray(r.participants)?r.participants[0]:r.participants)?.name||'Participant',title:(Array.isArray(r.tasks)?r.tasks[0]:r.tasks)?.title,points:r.points}))});
}catch(e){next(e);}});
router.use(requireAuth);
router.use(attachCoderedEvent);
const staff=(req,res,next)=>['admin','volunteer'].includes(req.user.role)?next():res.status(403).json({message:'Staff access required'});
router.get('/',async(req,res,next)=>{try{
 const [event,results,tasks]=await Promise.all([db.from('winter_event').select('*').eq('id',1).single(),allResults(req.event),runEventQuery(req.event,scope=>withEvent(db.from('tasks').select('id,title,description,points,category').in('id',TASK_IDS),scope))]);
 for(const result of [event,results,tasks])if(result.error)throw result.error;
 const locked=await lockEndedEvent(event.data);
 const {notice,noticeWarning}=await loadNotice(locked);
 const leaderboard=rankPlayers(results.data);
 const revealAll=['admin','volunteer'].includes(req.user.role);
 // Participants only receive the top 3; staff keep the full standings.
 res.set('Cache-Control','no-store').json({event:publicEvent(locked),notice,noticeWarning,serverNow:new Date().toISOString(),submissionsCloseAt:SUBMISSIONS_CLOSE_AT,leaderboard:revealAll?leaderboard:leaderboard.slice(0,3),tasks:houseTasks(tasks.data,results.data,req.user.userId,{revealAll}),recent:results.data.filter(r=>r.status==='approved').sort((a,b)=>b.verified_at.localeCompare(a.verified_at)).slice(0,8).map(r=>({id:r.id,name:(Array.isArray(r.participants)?r.participants[0]:r.participants)?.name||'Participant',title:(Array.isArray(r.tasks)?r.tasks[0]:r.tasks)?.title,points:r.points})),pending:results.data.filter(r=>r.status==='pending').length});
}catch(e){next(e);}});
router.post('/submit',async(req,res,next)=>{try{if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});if(submissionsClosed())return res.status(403).json({message:'Challenge submissions closed at 11:30 AM.'});const proof=String(req.body.proof||'').trim();const task=TASKS_BY_ID.get(req.body.taskId);if(!task||!proof||proof.length>2000)return res.status(400).json({message:'Choose a challenge and add proof (up to 2,000 characters).'});
 const mine=await runEventQuery(req.event,scope=>withEvent(db.from('winter_submissions').select('task_id').eq('user_id',req.user.userId),scope));
 if(mine.error)throw mine.error;
 const submittedIds=new Set((mine.data||[]).map(row=>row.task_id));
 if(submittedIds.has(task.id))return res.status(409).json({message:'You already submitted this challenge.'});
 const missing=firstMissingPrerequisite(task.id,submittedIds);
 if(missing)return res.status(423).json({message:`Complete Task ${missing.order} in House ${missing.house} to unlock Task ${task.order}.`});
 // Register the challenge row once if the migration has not seeded it yet.
 // Preserve existing rows and organizer edits on conflict.
 const seed=await writeWithEvent(req.event,fields=>db.from('tasks').upsert({...toTaskRow(task),...fields},{onConflict:'id',ignoreDuplicates:true}));
 if(seed.error)throw seed.error;
 const result=await writeWithEvent(req.event,fields=>db.from('winter_submissions').insert({user_id:req.user.userId,task_id:task.id,proof_text:proof,...fields}));if(result.error)return res.status(409).json({message:result.error.code==='23505'?'You already submitted this challenge.':'Submissions are closed or could not be saved.'});
 const nextTask=nextInHouse(task.id);
 res.status(201).json({message:nextTask?`Proof sent to the volunteers. Task ${nextTask.order} is now unlocked!`:`Proof sent to the volunteers. All ${tasksForHouse(task.house).length} challenges in House ${task.house} are submitted!`,unlockedTaskId:nextTask?.id||null});}catch(e){next(e);}});
router.get('/review',staff,async(req,res,next)=>{try{const current=await db.from('winter_event').select('*').eq('id',1).single();if(current.error)throw current.error;await lockEndedEvent(current.data);const r=await runEventQuery(req.event,scope=>withEvent(db.from('winter_submissions').select('id,proof_text,created_at,participants(name,participant_id),tasks(title,points)').eq('status','pending'),scope).order('created_at'));if(r.error)throw r.error;res.set('Cache-Control','no-store').json({submissions:r.data});}catch(e){next(e);}});
router.post('/action',staff,async(req,res,next)=>{try{const {action,submission,note}=req.body;if(!['start','reset','set','notice','clear-notice','approved','rejected'].includes(action))return res.status(400).json({message:'Invalid action'});if(['start','reset','set','notice','clear-notice'].includes(action)&&req.user.role!=='admin')return res.status(403).json({message:'Administrator access required'});if(action==='rejected'&&!String(note||'').trim())return res.status(400).json({message:'Add a reason for rejection.'});
 if(action==='clear-notice'){
  await saveNotice(null,null);
  return res.json({message:'Timer message deleted.'});
 }
 if(action==='notice'){
  const text=String(req.body.message||'').trim();
  const minutes=Number(req.body.minutes),seconds=Number(req.body.seconds);
  if(!text||text.length>NOTICE_LIMIT)return res.status(400).json({message:`Enter a message of up to ${NOTICE_LIMIT} characters.`});
  if(![minutes,seconds].every(n=>Number.isInteger(n))||minutes<0||minutes>99||seconds<0||seconds>59)return res.status(400).json({message:'Enter how long to show the message as minutes and seconds.'});
  const duration=minutes*60+seconds;
  if(duration<1)return res.status(400).json({message:'Show the message for at least 1 second.'});
  const until=new Date(Date.now()+duration*1000).toISOString();
  await saveNotice(text,until);
  return res.json({message:'Timer message is showing.',notice:{text,until}});
 }
 if(action==='reset'){
  const cleared=await db.from('winter_event').update({started_at:null,ends_at:null,finalized_at:null}).eq('id',1).select('id,started_at,ends_at,finalized_at').maybeSingle();
  if(cleared.error)throw cleared.error;
  if(!cleared.data)return res.status(409).json({message:'Could not reset the countdown.'});
  return res.json({message:'Countdown reset.',event:cleared.data});
 }
 if(action==='set'){
  const hours=Number(req.body.hours),minutes=Number(req.body.minutes),seconds=Number(req.body.seconds);
  if(![hours,minutes,seconds].every(n=>Number.isInteger(n))||hours<0||hours>99||minutes<0||minutes>59||seconds<0||seconds>59)return res.status(400).json({message:'Enter a remaining time as hours, minutes, and seconds.'});
  const remaining=hours*3600+minutes*60+seconds;
  const current=await db.from('winter_event').select('*').eq('id',1).single();
  if(current.error)throw current.error;
  const now=new Date();
  const patch={started_at:current.data.started_at||now.toISOString(),ends_at:new Date(now.getTime()+remaining*1000).toISOString(),finalized_at:remaining===0?now.toISOString():null};
  const saved=await db.from('winter_event').update(patch).eq('id',1).select('*').maybeSingle();
  if(saved.error)throw saved.error;
  if(!saved.data)return res.status(409).json({message:'Could not update the countdown.'});
  return res.json({message:'Countdown updated.',event:saved.data});
 }
 if(['approved','rejected'].includes(action)){
  const current=await db.from('winter_event').select('*').eq('id',1).single();
  if(current.error)throw current.error;
  await lockEndedEvent(current.data);
  const owned=await runEventQuery(req.event,scope=>withEvent(db.from('winter_submissions').select('id').eq('id',submission).eq('status','pending'),scope).maybeSingle());if(owned.error)throw owned.error;if(!owned.data)return res.status(409).json({message:'Proof already reviewed or missing'});
 }
 const r=await db.rpc('winter_action',{action,actor:req.user.userId,submission:submission||null,note:String(note||'').slice(0,500)||null});if(r.error)return res.status(409).json({message:r.error.message});res.json({message:'Saved.'});}catch(e){if(e.code==='TIMER_NOTICE_UNAVAILABLE')return res.status(503).json({message:e.message});next(e);}});
module.exports=router;
