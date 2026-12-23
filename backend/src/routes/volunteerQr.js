const express=require('express');
const db=require('../db');
const {requireAuth}=require('../auth');
const {UUID}=require('../nfc');
const {coderedEvent,venturexEvent,staffAllowed}=require('../event');
async function adminCanAssign(user){
  if(user.role!=='admin')return false;
  if(!['codered26','venturex26'].includes(user.eventKey))return false;
  const event=user.eventKey==='venturex26'?await venturexEvent():await coderedEvent();
  return Boolean(event&&await staffAllowed(user,event.id));
}
const router=express.Router();
const validCard=value=>/^vol0(?:0[1-9]|[1-6][0-9]|70)$/.test(value);
router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});

router.get('/qr',requireAuth,async(req,res,next)=>{try{
  if(!(await adminCanAssign(req.user)))return res.status(403).json({message:'Admin access required'});
  const cards=await db.from('volunteer_qr_cards').select('card_code,staff_id,staff_role,assigned_at').order('card_code');
  if(cards.error&&['42P01','PGRST205'].includes(cards.error.code))return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(cards.error)throw cards.error;
  res.json({cards:cards.data||[]});
}catch(error){next(error);}});

router.get('/qr/:code',async(req,res,next)=>{try{
  if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
  const card=await db.from('volunteer_qr_cards').select('card_code,staff_id,staff_role').eq('card_code',req.params.code).maybeSingle();
  if(card.error&&['42P01','PGRST205'].includes(card.error.code))return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(card.error)throw card.error;
  if(!card.data)return res.status(404).json({message:'Volunteer card not found'});
  if(!card.data.staff_id)return res.json({status:'unassigned',cardId:req.params.code});
  const table=card.data.staff_role==='admin'?'admins':'volunteers';
  const staff=await db.from(table).select('id,name').eq('id',card.data.staff_id).maybeSingle();
  if(staff.error)throw staff.error;
  if(!staff.data)return res.status(409).json({message:'Assigned staff account is missing'});
  const access=await db.from('staff_event_access').select('event_id,events:event_id(event_key,name)').eq('staff_id',staff.data.id).eq('staff_role',card.data.staff_role);
  if(access.error)throw access.error;
  res.json({
    status:'assigned',
    cardId:req.params.code,
    staff:{name:staff.data.name,role:card.data.staff_role},
    events:(access.data||[]).map(row=>({eventKey:row.events?.event_key||null,name:row.events?.name||null})).filter(row=>row.eventKey)
  });
}catch(error){next(error);}});

router.put('/qr/:code/assignment',requireAuth,async(req,res,next)=>{try{
  if(!(await adminCanAssign(req.user)))return res.status(403).json({message:'Admin access required'});
  if(!validCard(req.params.code)||!UUID.test(req.body.staffId||'')||!['admin','volunteer'].includes(req.body.role))return res.status(400).json({message:'Valid volunteer card, staff ID and role are required'});
  const table=req.body.role==='admin'?'admins':'volunteers';
  const staff=await db.from(table).select('id').eq('id',req.body.staffId).maybeSingle();
  if(staff.error)throw staff.error;
  if(!staff.data)return res.status(404).json({message:'Staff account not found'});
  const event=req.user.eventKey==='venturex26'?await venturexEvent():await coderedEvent();
  const access=await db.from('staff_event_access').select('event_id').eq('staff_id',staff.data.id).eq('staff_role',req.body.role).eq('event_id',event.id).limit(1);
  if(access.error&&!['42P01','PGRST205'].includes(access.error.code))throw access.error;
  if(!access.error&&!(access.data||[]).length)return res.status(409).json({message:'Assign event access before issuing a volunteer card'});
  const existing=await db.from('volunteer_qr_cards').select('card_code').eq('staff_id',staff.data.id).eq('staff_role',req.body.role).limit(1);
  if(existing.error)throw existing.error;
  if((existing.data||[]).length)return res.status(409).json({message:'This staff account already has a volunteer card'});
  const assigned=await db.from('volunteer_qr_cards').update({staff_id:staff.data.id,staff_role:req.body.role,assigned_at:new Date().toISOString()}).eq('card_code',req.params.code).is('staff_id',null).select('card_code').maybeSingle();
  if(assigned.error)throw assigned.error;
  if(!assigned.data)return res.status(409).json({message:'Volunteer card is unavailable or already assigned'});
  res.json({assigned:true,cardId:req.params.code});
}catch(error){next(error);}});

router.patch('/qr/:code/unassign',requireAuth,async(req,res,next)=>{try{
  if(!(await adminCanAssign(req.user)))return res.status(403).json({message:'Admin access required'});
  if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
  const card=await db.from('volunteer_qr_cards').select('staff_id,staff_role').eq('card_code',req.params.code).maybeSingle();
  if(card.error)throw card.error;
  if(!card.data?.staff_id)return res.status(409).json({message:'Volunteer card is not assigned'});
  const event=req.user.eventKey==='venturex26'?await venturexEvent():await coderedEvent();
  const access=await db.from('staff_event_access').select('staff_id').eq('staff_id',card.data.staff_id).eq('staff_role',card.data.staff_role).eq('event_id',event.id).maybeSingle();
  if(access.error)throw access.error;
  if(!access.data)return res.status(403).json({message:'Card holder is not assigned to your event'});
  const cleared=await db.from('volunteer_qr_cards').update({staff_id:null,staff_role:null,assigned_at:null}).eq('card_code',req.params.code).eq('staff_id',card.data.staff_id).eq('staff_role',card.data.staff_role).select('card_code').maybeSingle();
  if(cleared.error)throw cleared.error;
  if(!cleared.data)return res.status(409).json({message:'Volunteer card is not assigned'});
  res.json({unassigned:true,cardId:req.params.code});
}catch(error){next(error);}});

module.exports=router;
