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

async function ensureHandle(participant,select='*'){
  if(!participant)return participant;
  const username=handleFromName(participant.name);
  if(!username||participant.username===username)return participant;
  const db=require('./db');
  const updated=await db.from('participants').update({username}).eq('id',participant.id).select(select).maybeSingle();
  if(updated.error){
    if(updated.error.code==='23505')return participant;
    throw updated.error;
  }
  return updated.data||{...participant,username};
}

module.exports={handleFromName,ensureHandle};
