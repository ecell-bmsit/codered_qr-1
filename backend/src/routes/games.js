const express=require('express');
const db=require('../db');
const {requireAuth}=require('../auth');
const {attachCoderedEvent,withEvent,runEventQuery}=require('../event');
const router=express.Router();
const ids=new Set(['snake','pong','bricks','dodge','memory']);
router.use(requireAuth);
router.use(attachCoderedEvent);
router.get('/:id/leaderboard',async(req,res,next)=>{try{
  if(!ids.has(req.params.id))return res.status(404).json({message:'Unknown game'});
  const result=await runEventQuery(req.event,scope=>withEvent(db.from('game_scores').select('participant_id,score,participants(name,username)').eq('game_id',req.params.id),scope).order('score',{ascending:req.params.id==='memory'}).order('updated_at',{ascending:true}).limit(50));
  if(result.error)throw result.error;
  res.set('Cache-Control','no-store').json({leaders:result.data.map((row,i)=>({rank:i+1,id:row.participant_id,name:row.participants?.username||row.participants?.name||'Participant',score:row.score}))});
}catch(error){next(error);}});
router.post('/:id/score',async(req,res,next)=>{try{
  if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});
  if(!ids.has(req.params.id))return res.status(404).json({message:'Unknown game'});
  const score=req.body?.score;
  if(!Number.isInteger(score)||score<0||score>1000000)return res.status(400).json({message:'Invalid score'});
  if(req.params.id==='memory'&&score<8)return res.status(400).json({message:'Finish the game first'});
  const result=await db.rpc('submit_game_score',{p_participant_id:req.user.userId,p_game_id:req.params.id,p_score:score});
  if(result.error)throw result.error;
  res.json({saved:true});
}catch(error){next(error);}});
module.exports=router;
