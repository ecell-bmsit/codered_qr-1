const {readVolunteerCards,rosterCardHolder,MISSING_ROSTER}=require('../volunteerCards');
const express=require('express');const db=require('../db');const {requireAuth}=require('../auth');const {UUID}=require('../nfc');const {attachCoderedEvent,withEvent,runEventQuery,writeWithEvent}=require('../event');const {isTeamScoped,actingVolunteerId}=require('./nfc');const {buildHolders}=require('../holders');const router=express.Router();router.use(requireAuth);router.use(attachCoderedEvent);

// Keep venue credentials out of public responses and shared caches.
const demoWifi={ssid:'CODE-RED-26',password:'codered26',demo:true};
const missingWifiTable=error=>['PGRST205','42P01'].includes(error?.code);
router.get('/wifi',async(req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(!['participant','admin'].includes(req.user.role))return res.status(403).json({message:'Participant or admin access required'});
  try{
    let result=req.event?.id?await db.from('event_wifi').select('ssid,password').eq('event_id',req.event.id).maybeSingle():await db.from('event_wifi').select('ssid,password').eq('id',1).maybeSingle();
    if(result.error?.code==='42703')result=await db.from('event_wifi').select('ssid,password').eq('id',1).maybeSingle();
    const {data,error}=result;
    if(error&&!missingWifiTable(error))throw error;
    const wifi=data?{...data,demo:false}:demoWifi;
    res.json(req.user.role==='admin'?{...wifi,canSave:!error}:wifi);
  }catch(error){next(error);}
});
router.put('/wifi',async(req,res,next)=>{
  res.set('Cache-Control','private, no-store');
  if(req.user.role!=='admin')return res.status(403).json({message:'Admin access required'});
  const {ssid,password}=req.body||{};
  if(typeof ssid!=='string'||!ssid.trim()||Buffer.byteLength(ssid)>32||/[\r\n\0]/.test(ssid)){
    return res.status(400).json({message:'Enter a Wi-Fi ID of up to 32 bytes.'});
  }
  if(typeof password!=='string'||!password.trim()||password.length>64||/[\r\n\0]/.test(password)){
    return res.status(400).json({message:'Enter a password of up to 64 characters.'});
  }
  try{
    let {error}=await db.from('event_wifi').upsert({id:1,ssid,password,...(req.event?.id?{event_id:req.event.id}:{})},{onConflict:'id'});
    if(error?.code==='42703')({error}=await db.from('event_wifi').upsert({id:1,ssid,password},{onConflict:'id'}));
    if(missingWifiTable(error))return res.status(503).json({message:'Run migration 008 to enable Wi-Fi settings.'});
    if(error)return res.status(500).json({message:'Could not save Wi-Fi settings. Try again.'});
    res.json({ssid,password,demo:false,canSave:true});
  }catch(error){next(error);}
});

router.get('/announcements',async(req,res,next)=>{try{const result=await runEventQuery(req.event,scope=>{let query=withEvent(db.from('announcements').select('*'),scope).order('created_at',{ascending:false}).limit(50);if(req.user.role==='participant')query=query.in('audience',['all','participants']);if(req.user.role==='volunteer')query=query.in('audience',['all','volunteers']);return query;});if(result.error)throw result.error;res.json({announcements:result.data||[]});}catch(error){next(error);}});
router.post('/announcements',async(req,res,next)=>{try{if(req.user.role!=='admin')return res.status(403).json({message:'Administrator access required'});const title=String(req.body.title||'').trim().slice(0,120);const message=String(req.body.message||'').trim().slice(0,1000);const priority=['low','medium','high'].includes(req.body.priority)?req.body.priority:'medium';const audience=['all','participants','volunteers'].includes(req.body.audience)?req.body.audience:'all';if(!title||!message)return res.status(400).json({message:'Title and message are required'});const result=await writeWithEvent(req.event,fields=>db.from('announcements').insert({title,message,priority,audience,...fields}).select().single());if(result.error)throw result.error;res.status(201).json({message:'Announcement published',announcement:result.data});}catch(error){next(error);}});
router.get('/help',async(req,res,next)=>{try{if(req.user.role==='participant'||['admin','volunteer'].includes(req.user.role)){const result=await runEventQuery(req.event,scope=>{let query=withEvent(db.from('help_requests').select('*,participants:user_id(id,name,email,team_id)'),scope).order('created_at',{ascending:false});if(req.user.role==='participant')query=query.eq('user_id',req.user.userId);return query;});if(result.error)throw result.error;return res.json({helpRequests:result.data||[]});}return res.status(403).json({message:'Access denied'});}catch(error){next(error);}});
router.post('/help',async(req,res,next)=>{try{if(req.user.role!=='participant')return res.status(403).json({message:'Participant access required'});const description=String(req.body.description||'').trim().slice(0,1000);const category=['general','technical','food','accommodation','medical'].includes(req.body.category)?req.body.category:'general';const priority=['low','medium','high','urgent'].includes(req.body.priority)?req.body.priority:'medium';if(description.length<10)return res.status(400).json({message:'Describe the issue in at least 10 characters'});const result=await writeWithEvent(req.event,fields=>db.from('help_requests').insert({user_id:req.user.userId,description,category,priority,status:'pending',...fields}).select().single());if(result.error)throw result.error;res.status(201).json({message:'Help request sent',helpRequest:result.data});}catch(error){next(error);}});
router.patch('/help/:id/resolve',async(req,res,next)=>{try{if(!['admin','volunteer'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});if(!UUID.test(req.params.id))return res.status(400).json({message:'Invalid request ID'});const result=await runEventQuery(req.event,scope=>withEvent(db.from('help_requests').update({status:'resolved',resolved_by:req.user.userId,resolved_at:new Date().toISOString()}).eq('id',req.params.id).eq('status','pending'),scope).select().maybeSingle());if(result.error)throw result.error;if(!result.data)return res.status(409).json({message:'Request was already resolved'});res.json({message:'Help request resolved',helpRequest:result.data});}catch(error){next(error);}});
router.get('/resources',async(req,res,next)=>{try{if(!['admin','volunteer'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});const {data,error}=await withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity'),req.event).order('name');if(error)throw error;res.json({resources:data||[]});}catch(error){next(error);}});
const EXTRAS_UNAVAILABLE='Extras are not configured yet. Apply database migration 031.';
// Shared with the VentureX desk. Callers check staff access first.
async function issueExtra(req,res,event){
  const requestId=req.body?.requestId;
  if(!UUID.test(req.params.id)||!UUID.test(requestId||''))return res.status(400).json({message:'Valid resource and request ID are required'});
  const scannerId=await actingVolunteerId(req.user);
  const result=await db.rpc('issue_extra_resource',{p_resource_id:req.params.id,p_event_id:event?.id||null,p_scanner_id:scannerId,p_request_id:requestId});
  if(['PGRST202','42883','42P01'].includes(result.error?.code))return res.status(503).json({message:EXTRAS_UNAVAILABLE});
  if(result.error)throw result.error;
  const {status,name}=result.data;
  if(status==='not_found')return res.status(404).json({message:'Resource not found'});
  if(status==='out_of_stock')return res.status(409).json({message:'Resource out of stock'});
  if(status==='duplicate')return res.json({message:'This extra was already recorded',duplicate:true});
  res.json({message:`+1 ${name} issued to an unregistered person.`});
}
router.post('/resources/:id/extra',async(req,res,next)=>{try{
  if(!['admin','volunteer'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});
  await issueExtra(req,res,req.event);
}catch(error){next(error);}});
function related(value){return Array.isArray(value)?value[0]||null:value||null;}
// Shared with VentureX tracking. Callers check staff access first.
async function resourceActivity(req,res,event){
  if(!UUID.test(req.params.id))return res.status(400).json({message:'Invalid resource ID'});
  const volunteerLogsQuery=(async()=>{
    const columns='id,card_code,action,created_at,scanner_id,volunteers:scanner_id(id,name)';
    function read(fields){
      const query=db.from('volunteer_resource_logs').select(fields).eq('resource_id',req.params.id).order('created_at',{ascending:false}).limit(3000);
      return withEvent(query,event);
    }
    const snapshot=await read(`${columns},shared_badge_number,roster_volunteer_id`);
    if(!MISSING_ROSTER.has(snapshot.error?.code))return snapshot;
    const shared=await read(`${columns},shared_badge_number`);
    return MISSING_ROSTER.has(shared.error?.code)?read(columns):shared;
  })();
  const [resource,transactions,volunteerLogs,extraLogs]=await Promise.all([
    withEvent(db.from('resources').select('id,name,category,total_quantity,distributed_quantity').eq('id',req.params.id),event).maybeSingle(),
    runEventQuery(event,scope=>withEvent(db.from('transactions').select('id,user_id,action,timestamp,participants:user_id(id,name,email,participant_id,team_id,track,hall,seat_number,college,mobile),volunteers:volunteer_id(id,name)').eq('resource_id',req.params.id),scope).order('timestamp',{ascending:false}).limit(3000)),
    volunteerLogsQuery,
    withEvent(db.from('extra_resource_logs').select('id,created_at,volunteers:scanner_id(id,name)',{count:'exact'}).eq('resource_id',req.params.id),event).order('created_at',{ascending:false}).limit(120)
  ]);
  if(resource.error)throw resource.error;
  if(!resource.data)return res.status(404).json({message:'Resource not found'});
  if(transactions.error)throw transactions.error;
  if(volunteerLogs.error&&!['42P01','PGRST205'].includes(volunteerLogs.error.code))throw volunteerLogs.error;
  if(extraLogs.error&&!['42P01','PGRST205'].includes(extraLogs.error.code))throw extraLogs.error;
  const extras=extraLogs.error?0:extraLogs.count||0;
  const volunteerRows=(volunteerLogs.data||[]).map(item=>({...item,card_code:item.shared_badge_number||item.card_code}));
  const cardCodes=[...new Set(volunteerRows.filter(item=>!item.shared_badge_number).map(item=>item.card_code))];
  const sharedCodes=[...new Set(volunteerRows.map(item=>item.shared_badge_number).filter(Boolean))];
  const [cards,shared]=await Promise.all([
    cardCodes.length?readVolunteerCards('card_code,staff_id,staff_role',columns=>db.from('volunteer_qr_cards').select(columns).in('card_code',cardCodes)):{data:[]},
    sharedCodes.length?withEvent(db.from('qr_badges').select('badge_number,holder:roster_volunteer_id(volunteer_id,name)').in('badge_number',sharedCodes),event):{data:[]}
  ]);
  if(cards.error&&!['42P01','PGRST205'].includes(cards.error.code))throw cards.error;
  if(shared.error)throw shared.error;
  const staffIds={admins:[],volunteers:[]};
  for(const card of cards.data||[]){
    if(card.staff_id&&card.staff_role==='admin')staffIds.admins.push(card.staff_id);
    if(card.staff_id&&card.staff_role==='volunteer')staffIds.volunteers.push(card.staff_id);
  }
  const rosterIds=[...new Set(volunteerRows.map(item=>item.roster_volunteer_id).filter(Boolean))];
  const [adminRows,volunteerStaff,rosterRows]=await Promise.all([
    staffIds.admins.length?db.from('admins').select('id,name').in('id',staffIds.admins):Promise.resolve({data:[]}),
    staffIds.volunteers.length?db.from('volunteers').select('id,name').in('id',staffIds.volunteers):Promise.resolve({data:[]}),
    rosterIds.length?db.from('volunteer_checkin_roster').select('volunteer_id,name').in('volunteer_id',rosterIds):Promise.resolve({data:[]})
  ]);
  if(adminRows.error)throw adminRows.error;
  if(volunteerStaff.error)throw volunteerStaff.error;
  if(rosterRows.error)throw rosterRows.error;
  const rosterNames=new Map(rosterRows.data.map(row=>[row.volunteer_id,row.name]));
  const staffNames=new Map([...(adminRows.data||[]),...(volunteerStaff.data||[])].map(row=>[row.id,row.name]));
  const cardHolders=new Map((cards.data||[]).map(card=>{
    const holder=rosterCardHolder(card);
    return [card.card_code,{name:holder?.name||staffNames.get(card.staff_id)||null,volunteerId:holder?.volunteer_id||null}];
  }));
  for(const badge of shared.data){
    const holder=rosterCardHolder(badge);
    if(holder)cardHolders.set(badge.badge_number,{name:holder.name,volunteerId:holder.volunteer_id});
  }
  const volunteerPeople=new Map();
  for(const item of volunteerRows){
    const scanner=related(item.volunteers);
    let holder=cardHolders.get(item.card_code);
    if(item.roster_volunteer_id)holder={name:rosterNames.get(item.roster_volunteer_id),volunteerId:item.roster_volunteer_id};
    else if(item.roster_volunteer_id===null&&holder?.volunteerId)holder=null;
    const key=holder?.volunteerId||item.card_code;
    const record=volunteerPeople.get(key)||{cardCode:item.card_code,volunteerId:holder?.volunteerId||null,name:holder?.name||'Unassigned volunteer',assigned:Boolean(holder?.name),claims:0,returns:0,issuedAt:null,issuedBy:null,returnedAt:null,returnedBy:null,lastActivity:item.created_at,events:[]};
    record.events.push({id:item.id,action:item.action,timestamp:item.created_at,volunteer:scanner?.name||null});
    if(item.action==='claim'){
      record.claims+=1;
      if(!record.issuedAt||item.created_at>=record.issuedAt){record.issuedAt=item.created_at;record.issuedBy=scanner?.name||null;}
    }
    if(item.action==='return'){
      record.returns+=1;
      if(!record.returnedAt||item.created_at>=record.returnedAt){record.returnedAt=item.created_at;record.returnedBy=scanner?.name||null;}
    }
    if(item.created_at>=record.lastActivity)record.lastActivity=item.created_at;
    volunteerPeople.set(key,record);
  }
  const volunteers=[...volunteerPeople.values()].map(record=>({...record,outstanding:Math.max(0,record.claims-record.returns)})).sort((a,b)=>b.outstanding-a.outstanding||String(b.issuedAt||b.lastActivity).localeCompare(String(a.issuedAt||a.lastActivity)));
  const events=[];
  let claims=0,returns=0;
  for(const item of transactions.data||[]){
    if(item.action==='claim')claims+=1;
    if(item.action==='return')returns+=1;
    const participant=related(item.participants);
    const volunteer=related(item.volunteers);
    const volunteerName=volunteer?.name||null;
    events.push({id:item.id,action:item.action,timestamp:item.timestamp,volunteer:volunteerName,participant:participant?{id:participant.id,name:participant.name,participant_id:participant.participant_id,team_id:participant.team_id}:null});
  }
  const holders=buildHolders(transactions.data,isTeamScoped(resource.data));
  const remaining=Math.max(0,(resource.data.total_quantity||0)-(resource.data.distributed_quantity||0));
  const participantOutstanding=holders.reduce((sum,item)=>sum+item.outstanding,0);
  const volunteerOutstanding=volunteers.reduce((sum,item)=>sum+item.outstanding,0);
  for(const item of volunteerRows){
    const scanner=related(item.volunteers);
    events.push({id:item.id,action:item.action,timestamp:item.created_at,volunteer:scanner?.name||null,kind:'volunteer',cardCode:item.card_code,participant:null});
  }
  for(const item of extraLogs.data||[]){
    events.push({id:item.id,action:'claim',timestamp:item.created_at,volunteer:related(item.volunteers)?.name||null,kind:'extra',participant:null});
  }
  events.sort((a,b)=>String(b.timestamp).localeCompare(String(a.timestamp)));
  res.json({
    resource:{...resource.data,remaining},
    stats:{claims:claims+volunteers.reduce((sum,item)=>sum+item.claims,0),returns:returns+volunteers.reduce((sum,item)=>sum+item.returns,0),outstanding:participantOutstanding+volunteerOutstanding,uniqueParticipants:holders.length,uniqueVolunteers:volunteers.length,volunteerClaims:volunteers.reduce((sum,item)=>sum+item.claims,0),volunteerOutstanding,extras,remaining},
    participants:holders,
    volunteers,
    events:events.slice(0,120)
  });
}
router.get('/resources/:id/activity',async(req,res,next)=>{try{
  if(!['admin','volunteer'].includes(req.user.role))return res.status(403).json({message:'Staff access required'});
  await resourceActivity(req,res,req.event);
}catch(error){next(error);}});
module.exports=router;
module.exports.issueExtra=issueExtra;
module.exports.resourceActivity=resourceActivity;
