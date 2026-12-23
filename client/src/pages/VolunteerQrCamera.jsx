import {useEffect,useRef,useState} from 'react';

export function VolunteerQrCamera({onScan,paused=false}){
  const id=useRef(`volunteer-qr-${crypto.randomUUID()}`);
  const callback=useRef(onScan);
  const pausedRef=useRef(paused);
  const scanner=useRef(null);
  const starting=useRef(false);
  const mounted=useRef(false);
  const [state,setState]=useState('idle');
  const [error,setError]=useState('');
  callback.current=onScan;
  pausedRef.current=paused;

  async function start(){
    if(starting.current||scanner.current)return;
    starting.current=true;
    setState('starting');setError('');
    let instance;
    try{
      const {Html5Qrcode}=await import('html5-qrcode');
      if(!mounted.current)return;
      instance=new Html5Qrcode(id.current,false);
      await instance.start({facingMode:'environment'},{fps:10,qrbox:(width,height)=>{
        const side=Math.max(80,Math.floor(Math.min(width,height)*0.7));
        return {width:side,height:side};
      }},value=>{if(!pausedRef.current)callback.current(value);},()=>{});
      if(!mounted.current){await instance.stop();return;}
      scanner.current=instance;
      setState('running');
    }catch(cause){
      try{await instance?.stop();}catch{}
      if(mounted.current){
        setState('error');
        setError(cause?.name==='NotAllowedError'?'Camera permission was denied. Allow camera access for this site, then retry.':cause?.message||'Camera could not start. Tap Retry camera.');
      }
    }finally{starting.current=false;}
  }

  useEffect(()=>{
    mounted.current=true;
    start();
    return()=>{
      mounted.current=false;
      const active=scanner.current;
      scanner.current=null;
      if(active)active.stop().catch(()=>{});
    };
  },[]);

  return <div className="volunteer-qr-camera">
    <div id={id.current} className="qr-reader" style={{minHeight:240}}/>
    {state!=='running'&&<button type="button" disabled={state==='starting'} onClick={start}>{state==='starting'?'OPENING CAMERA…':'RETRY CAMERA'}</button>}
    {error&&<p role="alert" className="error">{error}</p>}
  </div>;
}
