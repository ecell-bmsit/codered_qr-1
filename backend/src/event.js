const db=require('./db');
const MISSING=new Set(['42P01','PGRST205']);

async function eventByKey(eventKey){
  const result=await db.from('events').select('id,event_key,name,status').eq('event_key',eventKey).maybeSingle();
  if(result.error&&MISSING.has(result.error.code))return null;
  if(result.error)throw result.error;
  return result.data||null;
}

async function coderedEvent(){return eventByKey('codered26');}
async function venturexEvent(){return eventByKey('venturex26');}

function withEvent(query,event){
  return event?.id?query.eq('event_id',event.id):query;
}

async function runEventQuery(event,build){
  const result=await build(event);
  if(result?.error?.code==='42703'&&event?.id)return build({...event,id:null});
  return result;
}

function eventFields(event){
  return event?.id?{event_id:event.id}:{};
}

async function writeWithEvent(event,write){
  const result=await write(eventFields(event));
  if(result?.error?.code==='42703'&&event?.id)return write({});
  return result;
}

async function staffAllowed(user,eventId){
  if(!eventId||!user||!['admin','volunteer'].includes(user.role))return false;
  const result=await db.from('staff_event_access').select('staff_id').eq('staff_id',user.userId).eq('staff_role',user.role).eq('event_id',eventId).maybeSingle();
  if(result.error&&MISSING.has(result.error.code))return true;
  if(result.error)throw result.error;
  return Boolean(result.data);
}

async function requireCoderedAccess(req,res){
  if(req.user?.eventKey==='venturex26'){
    res.status(403).json({message:'This endpoint is not available for VentureX'});
    return null;
  }
  const event=await coderedEvent();
  if(!event)return {id:null,event_key:'codered26'};
  if(req.user?.role==='participant'){
    const row=await db.from('participants').select('id,event_id').eq('id',req.user.userId).maybeSingle();
    if(row.error)throw row.error;
    if(!row.data){
      res.status(401).json({message:'This account is no longer registered'});
      return null;
    }
    if(row.data.event_id&&row.data.event_id!==event.id){
      res.status(403).json({message:'This endpoint is not available for VentureX'});
      return null;
    }
  }else if(['admin','volunteer'].includes(req.user?.role)){
    if(!(await staffAllowed(req.user,event.id))){
      res.status(403).json({message:'This staff account is not assigned to CodeRed'});
      return null;
    }
  }
  return event;
}

function attachCoderedEvent(req,res,next){
  requireCoderedAccess(req,res).then(event=>{
    if(!event)return;
    req.event=event;
    next();
  }).catch(next);
}

module.exports={eventByKey,coderedEvent,venturexEvent,withEvent,runEventQuery,eventFields,writeWithEvent,staffAllowed,requireCoderedAccess,attachCoderedEvent,MISSING};
