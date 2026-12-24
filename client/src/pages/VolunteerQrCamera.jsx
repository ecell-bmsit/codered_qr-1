import {useEffect,useRef,useState} from 'react';

export function VolunteerQrCamera({onScan,paused=false}){
  const id=useRef(`volunteer-qr-${crypto.randomUUID()}`);
  const callback=useRef(onScan);
  const pausedRef=useRef(paused);
  const lastRead=useRef({});
  const scanner=useRef(null);
  const starting=useRef(false);
  const startPromise=useRef(null);
  const stopping=useRef(Promise.resolve());
  const generation=useRef(0);
  const mounted=useRef(false);
  const [state,setState]=useState('idle');
  const [error,setError]=useState('');
  useEffect(()=>{
    if(state==='running')document.getElementById(id.current)?.closest('.volunteer-shell .volunteer-qr-camera')?.scrollIntoView({block:'nearest'});
  },[state]);
  callback.current=onScan;
  pausedRef.current=paused;

  function start(){
    if(!mounted.current||document.hidden||starting.current||scanner.current)return;
    const version=++generation.current;
    starting.current=true;
    setState('starting');setError('');
    const priorStop=stopping.current;
    startPromise.current=(async()=>{
      let instance;
      try{
        await priorStop;
        const {Html5Qrcode}=await import('html5-qrcode');
        if(!mounted.current||document.hidden||version!==generation.current)return;
        instance=new Html5Qrcode(id.current,false);
        await instance.start({facingMode:'environment'},{fps:10,qrbox:(width,height)=>{
          const side=Math.max(80,Math.floor(Math.min(width,height)*0.7));
          return {width:side,height:side};
        }},value=>{
          if(version!==generation.current)return;
          if(pausedRef.current){
            if(lastRead.current.value===value)lastRead.current.time=Date.now();
            return;
          }
          // Require a gap before reading the same badge again, even after a long review.
          const now=Date.now();
          const repeat=lastRead.current.value===value&&now-lastRead.current.time<1400;
          lastRead.current={value,time:now};
          if(!repeat)callback.current(value);
        },()=>{});
        if(!mounted.current||document.hidden||version!==generation.current){await instance.stop();return;}
        scanner.current=instance;
        setState('running');
      }catch(cause){
        try{await instance?.stop();}catch{}
        if(mounted.current&&version===generation.current){
          setState('error');
          setError(cause?.name==='NotAllowedError'?'Camera permission was denied. Allow camera access for this site, then retry.':cause?.message||'Camera could not start. Tap Retry camera.');
        }
      }finally{
        starting.current=false;
        if(mounted.current&&version!==generation.current&&document.visibilityState==='visible')start();
      }
    })();
  }

  function suspend(){
    generation.current++;
    const active=scanner.current;
    scanner.current=null;
    if(mounted.current)setState('idle');
    stopping.current=Promise.allSettled([startPromise.current,active?.stop()]).then(()=>{});
  }

  useEffect(()=>{
    mounted.current=true;
    const onVisibility=()=>{
      if(document.hidden)suspend();
      else start();
    };
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('pagehide',suspend);
    window.addEventListener('pageshow',onVisibility);
    start();
    return()=>{
      mounted.current=false;
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('pagehide',suspend);
      window.removeEventListener('pageshow',onVisibility);
      suspend();
    };
  },[]);

  return <div className={`volunteer-qr-camera ${state==='error'?'camera-error':''}`}>
    <div id={id.current} className="qr-reader" style={{minHeight:240}}/>
    {state!=='running'&&<button type="button" disabled={state==='starting'} onClick={start}>{state==='starting'?'OPENING CAMERA…':'RETRY CAMERA'}</button>}
    {error&&<p role="alert" className="error">{error}</p>}
  </div>;
}
