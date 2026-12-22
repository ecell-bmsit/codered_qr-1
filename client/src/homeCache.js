import {api} from './api';

const STORE_KEY='codered:home';

let snapshot=null;
const inflight={event:null,stats:null};

function persist(){
  try{
    if(snapshot)sessionStorage.setItem(STORE_KEY,JSON.stringify(snapshot));
    else sessionStorage.removeItem(STORE_KEY);
  }catch{}
}

function restore(userId){
  if(snapshot?.userId===userId)return snapshot;
  try{
    const saved=JSON.parse(sessionStorage.getItem(STORE_KEY)||'null');
    if(saved?.userId===userId){
      snapshot={userId,event:saved.event||null,stats:saved.stats||null};
      return snapshot;
    }
  }catch{}
  snapshot={userId,event:null,stats:null};
  return snapshot;
}

export function readHomeCache(userId){
  if(!userId)return null;
  const current=restore(userId);
  return current.event||current.stats?current:null;
}

export function rememberHome(userId,patch){
  if(!userId)return;
  const current=restore(userId);
  snapshot={
    userId,
    event:patch.event!==undefined?patch.event:current.event,
    stats:patch.stats!==undefined?patch.stats:current.stats
  };
  persist();
  return snapshot;
}

export function clearHomeCache(){
  snapshot=null;
  inflight.event=null;
  inflight.stats=null;
  persist();
}

function loadEvent(userId,force){
  const current=restore(userId);
  if(!force&&current.event)return Promise.resolve(current.event);
  if(!force&&inflight.event)return inflight.event;
  inflight.event=api('/api/participants/event').then(event=>{
    rememberHome(userId,{event});
    return event;
  }).finally(()=>{inflight.event=null;});
  return inflight.event;
}

function loadStats(userId,force){
  const current=restore(userId);
  if(!force&&current.stats)return Promise.resolve(current.stats);
  if(!force&&inflight.stats)return inflight.stats;
  inflight.stats=api('/api/network/stats').then(stats=>{
    rememberHome(userId,{stats});
    return stats;
  }).finally(()=>{inflight.stats=null;});
  return inflight.stats;
}

export function prefetchHome(user){
  if(user?.role!=='participant'||!user.userId)return Promise.resolve(null);
  return Promise.allSettled([loadEvent(user.userId),loadStats(user.userId)]).then(()=>restore(user.userId));
}

export function loadHomeEvent(userId,force=false){
  return loadEvent(userId,force);
}

export function loadHomeStats(userId,force=false){
  return loadStats(userId,force);
}
