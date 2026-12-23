const express=require('express');
const db=require('../db');
const {requireAuth}=require('../auth');
const {rankPlayers}=require('../winterRanking');
const {attachCoderedEvent,coderedEvent,withEvent,runEventQuery,writeWithEvent}=require('../event');
const router=express.Router();
const TASK_IDS=[1,2,3,4].map(n=>'c0260000-0000-4000-8000-00000000000'+n);
const bugHunt={
  id:TASK_IDS[3], title:'Hunt a bug', points:75, category:'technical',
  description:'Find and fix a bug in your project. Share how to reproduce it, what you changed, and how you verified the fix.',
};
function houseTasks(rows,results,userId){
  // The first three tasks were seeded by the original winter migration.
  const byId=new Map(rows.map(row=>[row.id,row]));
  if(!byId.has(bugHunt.id))byId.set(bugHunt.id,bugHunt);
  return TASK_IDS.flatMap((id,i)=>{
    const task=byId.get(id);
    if(!task)return [];
    const submission=results.find(s=>s.user_id===userId&&s.task_id===id)||null;
    return [{...task,house:i+1,submission}];
  });
}
async function allResults(event){const data=[];for(let start=0;;start+=1000){const r=await runEventQuery(event,scope=>withEvent(db.from('winter_submissions').select('id,user_id,task_id,status,points,review_note,verified_at,created_at,participants(name,participant_id),tasks(title)'),scope).order('id').range(start,start+999));if(r.error)return r;data.push(...r.data);if(r.data.length<1000)return {data,error:null};}}
// Public, read-only feed for the /timer display: no login needed.
router.get('/public',async(req,res,next)=>{try{
 const scope=await coderedEvent();
 const [event,results]=await Promise.all([db.from('winter_event').select('*').eq('id',1).single(),allResults(scope)]);
 for(const result of [event,results])if(result.error)throw result.error;
 res.set('Cache-Control','no-store').json({event:event.data,serverNow:new Date().toISOString(),recent:results.data.filter(r=>r.status==='approved').sort((a,b)=>b.verified_at.localeCompare(a.verified_at)).slice(0,8).map(r=>({id:r.id,name:(Array.isArray(r.participants)?r.participants[0]:r.participants)?.name||'Participant',title:(Array.isArray(r.tasks)?r.tasks[0]:r.tasks)?.title,points:r.points}))});
}catch(e){next(e);}});
router.use(requireAuth);
router.use(attachCoderedEvent);
const staff=(req,res,next)=>['admin','volunteer'].includes(req.user.role)?next():res.status(403).json({message:'Staff access required'});
router.get('/',async(req,res,next)=>{try{
 const [event,results,tasks]=await Promise.all([db.from('winter_event').select('*').eq('id',1).single(),allResults(req.event),runEventQuery(req.event,scope=>withEvent(db.from('tasks').select('id,title,description,points,category').in('id',TASK_IDS),scope))]);
 for(const result of [event,results,tasks])if(result.error)throw result.error;
 const leaderboard=rankPlayers(results.data);
 res.set('Cache-Control','no-store').json({event:event.data,serverNow:new Date().toISOString(),leaderboard,tasks:houseTasks(tasks.data,results.data,req.user.userId),recent:results.data.filter(r=>r.status==='approved').sort((a,b)=>b.verified_at.localeCompare(a.verified_at)).slice(0,8).map(r=>({id:r.id,name:(Array.isArray(r.participants)?r.participants[0]:r.participants)?.name||'Participant',title:(Array.isArray(r.tasks)?r.tasks[0]:r.tasks)?.title,points:r.points})),pending:results.data.filter(r=>r.status==='pending').length});
}catch(e){next(e);}});
router.post('/submit',async(req,res,next)=>{try{if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});const proof=String(req.body.proof||'').trim();if(!TASK_IDS.includes(req.body.taskId)||!proof||proof.length>2000)return res.status(400).json({message:'Choose a challenge and add proof (up to 2,000 characters).'});
 if(req.body.taskId===bugHunt.id){
   // Register the fourth task once for existing installations. Preserve organizer edits
   // and leave the shared task catalog unchanged on later submissions.
   const seed=await writeWithEvent(req.event,fields=>db.from('tasks').upsert({...bugHunt,proof_type:'text',requires_proof:true,is_active:false,...fields},{onConflict:'id',ignoreDuplicates:true}));
   if(seed.error)throw seed.error;
 }
 const result=await writeWithEvent(req.event,fields=>db.from('winter_submissions').insert({user_id:req.user.userId,task_id:req.body.taskId,proof_text:proof,...fields}));if(result.error)return res.status(409).json({message:result.error.code==='23505'?'You already submitted this challenge.':'Submissions are closed or could not be saved.'});res.status(201).json({message:'Proof sent to the volunteers.'});}catch(e){next(e);}});
router.get('/review',staff,async(req,res,next)=>{try{const r=await runEventQuery(req.event,scope=>withEvent(db.from('winter_submissions').select('id,proof_text,created_at,participants(name,participant_id),tasks(title,points)').eq('status','pending'),scope).order('created_at'));if(r.error)throw r.error;res.json({submissions:r.data});}catch(e){next(e);}});
router.post('/action',staff,async(req,res,next)=>{try{const {action,submission,note}=req.body;if(!['start','finalize','approved','rejected'].includes(action))return res.status(400).json({message:'Invalid action'});if(['start','finalize'].includes(action)&&req.user.role!=='admin')return res.status(403).json({message:'Administrator access required'});if(action==='rejected'&&!String(note||'').trim())return res.status(400).json({message:'Add a reason for rejection.'});
 if(['approved','rejected'].includes(action)){const owned=await runEventQuery(req.event,scope=>withEvent(db.from('winter_submissions').select('id').eq('id',submission).eq('status','pending'),scope).maybeSingle());if(owned.error)throw owned.error;if(!owned.data)return res.status(409).json({message:'Proof already reviewed or missing'});}
 const r=await db.rpc('winter_action',{action,actor:req.user.userId,submission:submission||null,note:String(note||'').slice(0,500)||null});if(r.error)return res.status(409).json({message:r.error.message});res.json({message:'Saved.'});}catch(e){next(e);}});
module.exports=router;
