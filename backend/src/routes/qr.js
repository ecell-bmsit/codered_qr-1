const express=require('express');
const db=require('../db');
const {requireAuth,optionalUser}=require('../auth');
const {UUID,decryptToken}=require('../nfc');
const router=express.Router();
const validNumber=value=>/^\d{3}$/.test(value)&&Number(value)>=1&&Number(value)<=255;
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.param('number',(req,res,next,number)=>validNumber(number)?next():res.status(400).json({message:'Badge number must be 001–255'}));

router.get('/:number',async(req,res,next)=>{try{
  const result=await db.from('qr_badges').select('badge_number,tag_id').eq('badge_number',req.params.number).maybeSingle();
  if(result.error)throw result.error;
  if(!result.data)return res.status(404).json({message:'Badge not found'});
  if(!result.data.tag_id)return res.json({status:'unassigned'});
  const user=await optionalUser(req);
  if(!user)return res.json({status:'login_required'});
  const tag=await db.from('participant_tags').select('status,public_token_ciphertext').eq('id',result.data.tag_id).maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data||tag.data.status!=='active')return res.status(410).json({message:'This badge is inactive. Contact the registration desk.'});
  const token=decryptToken(tag.data.public_token_ciphertext);
  res.json({status:'assigned',path:user.role==='volunteer'?`/volunteer/nfc/${token}`:`/nfc/t/${token}`});
}catch(error){next(error);}});

// Issue the participant's identity through /api/badges/issue first, then bind its tag ID.
// Printed numbers cannot be silently reassigned; lost badges retain their revoked identity.
router.put('/:number/assignment',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const {tagId}=req.body;
  if(!UUID.test(tagId||''))return res.status(400).json({message:'A valid tag ID is required'});
  const tag=await db.from('participant_tags').select('id').eq('id',tagId).eq('status','active').maybeSingle();
  if(tag.error)throw tag.error;
  if(!tag.data)return res.status(409).json({message:'Issue an active participant badge first'});
  const result=await db.from('qr_badges').update({tag_id:tagId,assigned_at:new Date().toISOString(),assigned_by:req.user.userId}).eq('badge_number',req.params.number).is('tag_id',null).select('badge_number').maybeSingle();
  if(result.error?.code==='23505')return res.status(409).json({message:'This participant badge already has a printed number'});
  if(result.error)throw result.error;
  if(!result.data){
    const existing=await db.from('qr_badges').select('tag_id').eq('badge_number',req.params.number).maybeSingle();
    if(existing.error)throw existing.error;
    if(existing.data?.tag_id===tagId)return res.json({assigned:true,badgeNumber:req.params.number});
    return res.status(409).json({message:'Badge unavailable or already assigned'});
  }
  res.json({assigned:true,badgeNumber:req.params.number});
}catch(error){next(error);}});
module.exports=router;
