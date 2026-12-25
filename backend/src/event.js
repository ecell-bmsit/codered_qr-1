const db=require('./db');
const {isAllowedCoderedParticipant,closedLoginMessage}=require('./participantLogin');
const MISSING=new Set(['42P01','PGRST205']);
const EVENT_TTL_MS=60000;
const STAFF_TTL_MS=20000;
const eventCache=new Map();
const staffCache=new Map();
const caching=!process.env.NODE_TEST_CONTEXT;

function cached(map,key){
  if(!caching)return undefined;
  const hit=map.get(key);
  if(!hit||hit.expires<=Date.now()){
    map.delete(key);
    return undefined;
  }
  return hit.value;
}

function remember(map,key,value,ttl){
  if(caching)map.set(key,{value,expires:Date.now()+ttl});
}

async function eventByKey(eventKey){
  const hit=cached(eventCache,eventKey);
  if(hit!==undefined)return hit;
  const result=await db.from('events').select('id,event_key,name,status').eq('event_key',eventKey).maybeSingle();
  if(result.error&&MISSING.has(result.error.code))return null;
  if(result.error)throw result.error;
  const value=result.data||null;
  remember(eventCache,eventKey,value,EVENT_TTL_MS);
  return value;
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
  const key=`${user.userId}:${user.role}:${eventId}`;
  const hit=cached(staffCache,key);
  if(hit!==undefined)return hit;
  const result=await db.from('staff_event_access').select('staff_id').eq('staff_id',user.userId).eq('staff_role',user.role).eq('event_id',eventId).maybeSingle();
  if(result.error&&MISSING.has(result.error.code))return true;
  if(result.error)throw result.error;
  const allowed=Boolean(result.data);
  remember(staffCache,key,allowed,STAFF_TTL_MS);
  return allowed;
}

async function requireCoderedAccess(req,res){
  if(req.user?.eventKey==='venturex26'){
    res.status(403).json({message:'This endpoint is not available for VentureX'});
    return null;
  }
  const event=await coderedEvent();
  if(req.user?.role==='participant'){
    const row=await db.from('participants').select('id,event_id,email,participant_id').eq('id',req.user.userId).maybeSingle();
    if(row.error)throw row.error;
    if(!row.data){
      res.status(401).json({message:'This account is no longer registered'});
      return null;
    }
    if(event&&row.data.event_id&&row.data.event_id!==event.id){
      res.status(403).json({message:'This endpoint is not available for VentureX'});
      return null;
    }
    if(!isAllowedCoderedParticipant(row.data)){
      res.status(403).json({message:closedLoginMessage});
      return null;
    }
  }
  if(!event)return {id:null,event_key:'codered26'};
  if(['admin','volunteer'].includes(req.user?.role)){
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
