const express=require('express');
const db=require('../db');
const {requireAuth}=require('../auth');
const {UUID}=require('../nfc');
const {coderedEvent,venturexEvent,staffAllowed,withEvent}=require('../event');
const {resourceEligibility,actingVolunteerId}=require('./nfc');
const {withMealAccess}=require('../mealAccess');
const MISSING=new Set(['42P01','PGRST205']);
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

function volunteerEligibility(resource,claims,returns){
  const checked=withMealAccess(resourceEligibility(resource,claims,returns),null);
  if(!checked.team_scoped)return checked;
  return {...checked,team_scoped:false,claim_count:checked.active_quantity,can_issue:!checked.blocked_reason&&checked.active_quantity<checked.claim_limit&&resource.distributed_quantity<resource.total_quantity};
}
async function requireCoderedStaff(req,res){
  if(!['volunteer','admin'].includes(req.user.role)){
    res.status(403).json({message:'Staff access required'});
    return null;
  }
  if(req.user.eventKey==='venturex26'){
    res.status(403).json({message:'This endpoint is not available for VentureX'});
    return null;
  }
  const event=await coderedEvent();
  if(event?.id&&!(await staffAllowed(req.user,event.id))){
    res.status(403).json({message:'This staff account is not assigned to CodeRed'});
    return null;
  }
  return event||{id:null};
}
async function cardIdentity(code){
  const card=await db.from('volunteer_qr_cards').select('card_code,staff_id,staff_role').eq('card_code',code).maybeSingle();
  if(card.error&&MISSING.has(card.error.code))return {missing:true};
  if(card.error)throw card.error;
  if(!card.data)return null;
  if(!card.data.staff_id)return {cardId:code,assigned:false,name:'Unassigned volunteer',role:null};
  const table=card.data.staff_role==='admin'?'admins':'volunteers';
  const staff=await db.from(table).select('id,name').eq('id',card.data.staff_id).maybeSingle();
  if(staff.error)throw staff.error;
  return {cardId:code,assigned:Boolean(staff.data),name:staff.data?.name||'Unassigned volunteer',role:card.data.staff_role};
}
async function volunteerClaims(cardCode,resourceId,event){
  let query=db.from('volunteer_resource_logs').select('action').eq('card_code',cardCode).eq('resource_id',resourceId).in('action',['claim','return']);
  if(event?.id)query=query.eq('event_id',event.id);
  const logs=await query;
  if(logs.error&&MISSING.has(logs.error.code))return {missing:true};
  if(logs.error)throw logs.error;
  const claims=(logs.data||[]).filter(item=>item.action==='claim').length;
  const returns=(logs.data||[]).filter(item=>item.action==='return').length;
  return {claims,returns};
}

router.get('/qr/:code/check',requireAuth,async(req,res,next)=>{try{
  if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
  const resourceId=String(req.query.resourceId||'');
  if(!UUID.test(resourceId))return res.status(400).json({message:'A resource is required'});
  const event=await requireCoderedStaff(req,res);
  if(!event)return;
  const identity=await cardIdentity(req.params.code);
  if(identity?.missing)return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(!identity)return res.status(404).json({message:'Volunteer card not found'});
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),event).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  const history=await volunteerClaims(req.params.code,resourceId,event);
  if(history.missing)return res.status(503).json({message:'Volunteer resource logging is not configured yet. Apply database migration 022.'});
  res.json({
    kind:'volunteer',
    cardId:req.params.code,
    assigned:identity.assigned,
    participant:{name:identity.name,participantId:req.params.code,teamId:null,role:identity.role||'volunteer'},
    resource:volunteerEligibility(resource.data,history.claims,history.returns)
  });
}catch(error){next(error);}});

router.post('/qr/:code/action',requireAuth,async(req,res,next)=>{try{
  if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
  const {resourceId,action,requestId}=req.body||{};
  if(!UUID.test(resourceId||'')||!['claim','return'].includes(action)||!UUID.test(requestId||''))return res.status(400).json({message:'Valid resource, action, and request ID are required'});
  const event=await requireCoderedStaff(req,res);
  if(!event)return;
  const identity=await cardIdentity(req.params.code);
  if(identity?.missing)return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(!identity)return res.status(404).json({message:'Volunteer card not found'});
  const prior=await db.from('volunteer_resource_logs').select('id,action,card_code,resource_id').eq('request_id',requestId).maybeSingle();
  if(prior.error&&MISSING.has(prior.error.code))return res.status(503).json({message:'Volunteer resource logging is not configured yet. Apply database migration 022.'});
  if(prior.error)throw prior.error;
  if(prior.data)return res.json({message:'This action was already recorded',duplicate:true});
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),event).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  const history=await volunteerClaims(req.params.code,resourceId,event);
  if(history.missing)return res.status(503).json({message:'Volunteer resource logging is not configured yet. Apply database migration 022.'});
  const checked=volunteerEligibility(resource.data,history.claims,history.returns);
  if(action==='claim'&&resource.data.distributed_quantity>=resource.data.total_quantity)return res.status(409).json({message:'Resource out of stock'});
  if(action==='claim'&&checked.blocked_reason)return res.status(403).json({message:checked.blocked_reason});
  if(action==='claim'&&!checked.can_issue)return res.status(409).json({message:checked.claim_count>=checked.claim_limit?`Claim limit reached (${checked.claim_count}/${checked.claim_limit}).`:'Cannot issue this item.'});
  if(action==='return'&&!checked.can_return)return res.status(409).json({message:'No active claim to return'});
  const nextDistributed=resource.data.distributed_quantity+(action==='claim'?1:-1);
  const stock=await db.from('resources').update({distributed_quantity:nextDistributed}).eq('id',resourceId).eq('distributed_quantity',resource.data.distributed_quantity).select('id').maybeSingle();
  if(stock.error)throw stock.error;
  if(!stock.data)return res.status(409).json({message:'Resource stock changed. Scan again.'});
  const scannerId=await actingVolunteerId(req.user);
  const saved=await db.from('volunteer_resource_logs').insert({
    card_code:req.params.code,
    resource_id:resourceId,
    scanner_id:scannerId,
    action,
    request_id:requestId,
    ...(event?.id?{event_id:event.id}:{})
  });
  if(saved.error){
    await db.from('resources').update({distributed_quantity:resource.data.distributed_quantity}).eq('id',resourceId).eq('distributed_quantity',nextDistributed);
    if(saved.error.code==='23505')return res.json({message:'This action was already recorded',duplicate:true});
    throw saved.error;
  }
  res.json({message:`${resource.data.name} ${action==='claim'?'issued':'returned'} for volunteer ${identity.assigned?identity.name:req.params.code}.`});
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
