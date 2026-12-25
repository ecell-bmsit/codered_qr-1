const KEY='codered:venturex-home';

export function readVenturexCache(userId){
  if(!userId)return null;
  try{
    const value=JSON.parse(sessionStorage.getItem(KEY)||'null');
    if(value?.profile){
      const safe={userId:value.userId,stats:value.stats||null};
      sessionStorage.setItem(KEY,JSON.stringify(safe));
      return safe.userId===userId?safe:null;
    }
    return value?.userId===userId?value:null;
  }catch{return null;}
}

export function rememberVenturexHome(userId,patch){
  if(!userId)return;
  const previous=readVenturexCache(userId)||{};
  const next={userId,stats:patch.stats??previous.stats??null};
  try{sessionStorage.setItem(KEY,JSON.stringify(next));}catch{}
  return next;
}

export function clearVenturexCache(){
  try{sessionStorage.removeItem(KEY);}catch{}
}
