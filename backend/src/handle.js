function slugPart(value){
  return String(value||'')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g,'');
}

function handleFromName(name){
  return String(name||'')
    .trim()
    .split(/[\s._-]+/)
    .map(slugPart)
    .filter(Boolean)
    .join('_')
    .slice(0,80);
}

async function ensureHandle(participant,select='*',eventId=null){
  if(!participant)return participant;
  const username=handleFromName(participant.name);
  if(!username||participant.username===username)return participant;
  const db=require('./db');
  const scope=eventId||participant.event_id||null;
  let query=db.from('participants').update({username}).eq('id',participant.id);
  if(scope)query=query.eq('event_id',scope);
  let updated=await query.select(select).maybeSingle();
  if(updated.error?.code==='42703'&&scope)updated=await db.from('participants').update({username}).eq('id',participant.id).select(select).maybeSingle();
  if(updated.error){
    if(updated.error.code==='23505')return participant;
    throw updated.error;
  }
  return updated.data||{...participant,username};
}

module.exports={handleFromName,ensureHandle};
