import {useCallback,useEffect,useRef,useState} from 'react';
import {api} from './api';

// A lost response can follow a committed transaction. Keep its ID until
// acknowledgement or until the volunteer explicitly discards the scan.
export function useInventoryAction(){
  const requests=useRef(new Map());
  async function submit(path,body){
    const key=JSON.stringify([path,body]);
    const requestId=requests.current.get(key)??crypto.randomUUID();
    requests.current.set(key,requestId);
    const result=await api(path,{method:'POST',body:JSON.stringify({...body,requestId})});
    requests.current.delete(key);
    return result;
  }
  return {submit,discard:()=>requests.current.clear()};
}

export function useInventory(path='/api/operations/resources',{requireVolunteer=false}={}){
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const current=useRef(null);
  const refresh=useCallback(async()=>{
    // An action refresh supersedes an older poll, even if the poll finishes last.
    const request=new AbortController();
    current.current?.abort();
    current.current=request;
    try{
      const snapshot=await api(path,{signal:request.signal});
      if(request.signal.aborted)return;
      if(requireVolunteer&&snapshot.viewerRole!=='volunteer')throw new Error('Volunteer login required');
      setData(snapshot);
      setError('');
    }catch(cause){
      if(!request.signal.aborted)setError(cause.message);
    }finally{
      if(current.current===request)current.current=null;
    }
  },[path,requireVolunteer]);

  useEffect(()=>{
    const poll=()=>{if(!document.hidden&&!current.current)refresh();};
    refresh();
    const timer=setInterval(poll,15000);
    document.addEventListener('visibilitychange',poll);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',poll);
      current.current?.abort();
    };
  },[refresh]);

  return {data,resources:data?.resources??null,refresh,error};
}
