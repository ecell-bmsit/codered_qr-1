const express=require('express');
const db=require('../db');
const {requireAuth,optionalUser}=require('../auth');
const {readVolunteerCards,rosterCardHolder,validCoderedBadge,MISSING_ROSTER}=require('../volunteerCards');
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
  const cards=await readVolunteerCards('card_code,staff_id,staff_role,assigned_at',columns=>db.from('volunteer_qr_cards').select(columns).order('card_code'),{includeHolder:req.user.eventKey==='codered26'});
  if(cards.error&&['42P01','PGRST205'].includes(cards.error.code))return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(cards.error)throw cards.error;
  res.json({cards:cards.data||[]});
}catch(error){next(error);}});

router.get('/qr/:code',async(req,res,next)=>{try{
  if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
  const card=await readVolunteerCards('card_code,staff_id,staff_role',columns=>db.from('volunteer_qr_cards').select(columns).eq('card_code',req.params.code).maybeSingle());
  if(card.error&&['42P01','PGRST205'].includes(card.error.code))return res.status(503).json({message:'Volunteer cards are not configured yet'});
  if(card.error)throw card.error;
  if(!card.data)return res.status(404).json({message:'Volunteer card not found'});
  const holder=rosterCardHolder(card.data);
  if(holder){
    const user=await optionalUser(req);
    const event=user&&['admin','volunteer'].includes(user.role)&&user.eventKey!=='venturex26'?await coderedEvent():null;
    if(!event?.id||!(await staffAllowed(user,event.id)))return res.json({status:'staff_only',cardId:req.params.code});
    return res.json({status:'assigned',cardId:req.params.code,staff:{name:holder.name,role:'volunteer',volunteerId:holder.volunteer_id},events:[]});
  }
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
  if(['23505','23514'].includes(assigned.error?.code))return res.status(409).json({message:'Volunteer card is unavailable or already assigned'});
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
const rosterUnavailable='Shared QR check-in is not configured yet. Apply migration 027.';

router.get('/checkin',requireAuth,async(req,res,next)=>{try{
  const event=await requireCoderedStaff(req,res);
  if(!event)return;
  if(!event.id)return res.status(503).json({message:rosterUnavailable});
  const [roster,cards,badges]=await Promise.all([
    db.from('volunteer_checkin_roster').select('volunteer_id,name').order('volunteer_id'),
    db.from('volunteer_qr_cards').select('card_code,roster_volunteer_id').not('roster_volunteer_id','is',null),
    withEvent(db.from('qr_badges').select('badge_number,roster_volunteer_id').not('roster_volunteer_id','is',null),event)
  ]);
  const error=roster.error||cards.error||badges.error;
  if(MISSING_ROSTER.has(error?.code))return res.status(503).json({message:rosterUnavailable});
  if(error)throw error;
  const assigned=new Map(cards.data.map(card=>[card.roster_volunteer_id,card.card_code]));
  for(const badge of badges.data)assigned.set(badge.roster_volunteer_id,badge.badge_number);
  res.json({volunteers:roster.data.map(holder=>({id:holder.volunteer_id,name:holder.name,cardCode:assigned.get(holder.volunteer_id)||null}))});
}catch(error){next(error);}});

router.put('/qr/:code/checkin',requireAuth,async(req,res,next)=>{try{
  const event=await requireCoderedStaff(req,res);
  if(!event)return;
  if(!event.id)return res.status(503).json({message:rosterUnavailable});
  const volunteerId=req.body?.volunteerId;
  if(!validCard(req.params.code)||typeof volunteerId!=='string'||!/^VOL[0-9]{2,}$/.test(volunteerId)){
    return res.status(400).json({message:'Select a volunteer and scan a printed volunteer card'});
  }
  const holder=await db.from('volunteer_checkin_roster').select('volunteer_id,name').eq('volunteer_id',volunteerId).maybeSingle();
  if(MISSING_ROSTER.has(holder.error?.code))return res.status(503).json({message:rosterUnavailable});
  if(holder.error)throw holder.error;
  if(!holder.data)return res.status(404).json({message:'Volunteer not found in the check-in roster'});
  const done=()=>res.json({volunteer:{id:volunteerId,name:holder.data.name,cardCode:req.params.code}});
  const shared=await withEvent(db.from('qr_badges').select('badge_number').eq('roster_volunteer_id',volunteerId),event).maybeSingle();
  if(shared.error)throw shared.error;
  if(shared.data)return res.status(409).json({message:`This volunteer already has badge ${shared.data.badge_number}`});
  const assigned=await db.from('volunteer_qr_cards')
    .update({roster_volunteer_id:volunteerId,roster_assigned_at:new Date().toISOString()})
    .eq('card_code',req.params.code).is('staff_id',null).is('roster_volunteer_id',null).select('card_code').maybeSingle();
  if(MISSING_ROSTER.has(assigned.error?.code))return res.status(503).json({message:rosterUnavailable});
  if(assigned.error&&assigned.error.code!=='23505')throw assigned.error;
  if(assigned.data)return done();
  const existing=await db.from('volunteer_qr_cards').select('card_code').eq('roster_volunteer_id',volunteerId).maybeSingle();
  if(existing.error)throw existing.error;
  if(existing.data?.card_code===req.params.code)return done();
  return res.status(409).json({message:existing.data?
    `This volunteer already has card ${existing.data.card_code}`:'Volunteer card is unavailable or already assigned'});
}catch(error){next(error);}});

router.patch('/qr/:code/checkin/unlink',requireAuth,async(req,res,next)=>{try{
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const event=await requireCoderedStaff(req,res);
  if(!event)return;
  if(!event.id)return res.status(503).json({message:rosterUnavailable});
  const code=req.params.code;
  const {volunteerId}=req.body||{};
  if((!validCard(code)&&!validCoderedBadge(code))||typeof volunteerId!=='string'||!/^VOL[0-9]{2,}$/.test(volunteerId))return res.status(400).json({message:'A valid card and volunteer ID are required'});
  const result=await db.rpc('unlink_roster_volunteer_card',{p_code:code,p_volunteer_id:volunteerId,p_event_id:event.id});
  if(['42883','PGRST202'].includes(result.error?.code))return res.status(503).json({message:'Apply migration 030 to unlink volunteer cards.'});
  if(result.error)throw result.error;
  if(!result.data)return res.status(409).json({message:'This card is no longer linked to that volunteer. Refresh the roster.'});
  res.json({message:`${code} unlinked and available to assign again.`});
}catch(error){next(error);}});

async function cardIdentity(code){
  const card=await readVolunteerCards('card_code,staff_id,staff_role',columns=>db.from('volunteer_qr_cards').select(columns).eq('card_code',code).maybeSingle());
  if(card.error&&MISSING.has(card.error.code))return {missing:true};
  if(card.error)throw card.error;
  if(!card.data)return null;
  const holder=rosterCardHolder(card.data);
  if(holder)return {cardId:code,assigned:true,name:holder.name,role:'volunteer',volunteerId:holder.volunteer_id};
  if(!card.data.staff_id)return {cardId:code,assigned:false,name:'Unassigned volunteer',role:null};
  const table=card.data.staff_role==='admin'?'admins':'volunteers';
  const staff=await db.from(table).select('id,name').eq('id',card.data.staff_id).maybeSingle();
  if(staff.error)throw staff.error;
  return {cardId:code,assigned:Boolean(staff.data),name:staff.data?.name||'Unassigned volunteer',role:card.data.staff_role};
}
async function volunteerClaims({cardId:cardCode,volunteerId},resourceId,event){
  const cardColumn=validCoderedBadge(cardCode)?'shared_badge_number':'card_code';
  const read=(ownerColumn,owner)=>withEvent(db.from('volunteer_resource_logs').select('action').eq(ownerColumn,owner).eq('resource_id',resourceId).in('action',['claim','return']),event);
  let logs;
  if(volunteerId)logs=await read('roster_volunteer_id',volunteerId);
  else logs=await read(cardColumn,cardCode).is('roster_volunteer_id',null);
  if(MISSING_ROSTER.has(logs.error?.code))logs=await read(cardColumn,cardCode);
  if(logs.error&&MISSING.has(logs.error.code))return {missing:true};
  if(logs.error)throw logs.error;
  const claims=(logs.data||[]).filter(item=>item.action==='claim').length;
  const returns=(logs.data||[]).filter(item=>item.action==='return').length;
  return {claims,returns};
}

async function checkVolunteerResource(req,res,event,identity){
  const resourceId=String(req.query.resourceId||'');
  if(!UUID.test(resourceId))return res.status(400).json({message:'A resource is required'});
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),event).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  const history=await volunteerClaims(identity,resourceId,event);
  if(history.missing)return res.status(503).json({message:'Volunteer resource logging is not configured yet. Apply database migration 022.'});
  res.json({
    kind:'volunteer',
    cardId:identity.cardId,
    assigned:identity.assigned,
    participant:{name:identity.name,participantId:identity.volunteerId||identity.cardId,teamId:null,role:identity.role||'volunteer'},
    resource:volunteerEligibility(resource.data,history.claims,history.returns)
  });
}

async function recordVolunteerResource(req,res,event,identity){
  const {resourceId,action,requestId}=req.body||{};
  if(!UUID.test(resourceId||'')||!['claim','return'].includes(action)||!UUID.test(requestId||''))return res.status(400).json({message:'Valid resource, action, and request ID are required'});
  const prior=await db.from('volunteer_resource_logs').select('id').eq('request_id',requestId).maybeSingle();
  if(prior.error&&MISSING.has(prior.error.code))return res.status(503).json({message:'Volunteer resource logging is not configured yet. Apply database migration 022.'});
  if(prior.error)throw prior.error;
  if(prior.data)return res.json({message:'This action was already recorded',duplicate:true});
  const resource=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',resourceId),event).maybeSingle();
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  const history=await volunteerClaims(identity,resourceId,event);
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
  const log={
    [validCoderedBadge(identity.cardId)?'shared_badge_number':'card_code']:identity.cardId,
    resource_id:resourceId,
    scanner_id:scannerId,
    action,
    request_id:requestId,
    ...(event?.id?{event_id:event.id}:{})
  };
  let saved=await db.from('volunteer_resource_logs').insert({...log,roster_volunteer_id:identity.volunteerId||null});
  if(MISSING_ROSTER.has(saved.error?.code))saved=await db.from('volunteer_resource_logs').insert(log);
  if(saved.error){
    await db.from('resources').update({distributed_quantity:resource.data.distributed_quantity}).eq('id',resourceId).eq('distributed_quantity',nextDistributed);
    if(saved.error.code==='23505')return res.json({message:'This action was already recorded',duplicate:true});
    throw saved.error;
  }
  res.json({message:`${resource.data.name} ${action==='claim'?'issued':'returned'} for volunteer ${identity.assigned?identity.name:identity.cardId}.`});
}

function forLegacyCard(handle){
  return async(req,res,next)=>{try{
    if(!validCard(req.params.code))return res.status(400).json({message:'Volunteer card must be vol001-vol070'});
    const event=await requireCoderedStaff(req,res);
    if(!event)return;
    const identity=await cardIdentity(req.params.code);
    if(identity?.missing)return res.status(503).json({message:'Volunteer cards are not configured yet'});
    if(!identity)return res.status(404).json({message:'Volunteer card not found'});
    await handle(req,res,event,identity);
  }catch(error){next(error);}};
}

router.get('/qr/:code/check',requireAuth,forLegacyCard(checkVolunteerResource));
router.post('/qr/:code/action',requireAuth,forLegacyCard(recordVolunteerResource));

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
module.exports.checkVolunteerResource=checkVolunteerResource;
module.exports.recordVolunteerResource=recordVolunteerResource;
