import {api} from './api';

const desks=new Map();
const TTL_MS=15000;

export function peekDesk(number){
  const hit=desks.get(number);
  if(!hit||Date.now()-hit.at>TTL_MS)return null;
  return hit.data||null;
}

export function prefetchDesk(number){
  const current=desks.get(number);
  if(current?.pending)return current.pending;
  if(current?.data&&Date.now()-current.at<=TTL_MS)return Promise.resolve(current.data);
  const pending=api(`/api/qr/${encodeURIComponent(number)}/desk`).then(data=>{
    desks.set(number,{data,at:Date.now()});
    return data;
  }).catch(error=>{
    desks.delete(number);
    throw error;
  });
  desks.set(number,{pending,at:Date.now()});
  return pending;
}

export function rememberDesk(number,data){
  if(number&&data)desks.set(number,{data,at:Date.now()});
}
