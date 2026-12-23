import {useEffect,useRef,useState} from 'react';

export function VolunteerQrCamera({onScan,paused=false}){
  const holder=useRef(null);
  const callback=useRef(onScan);
  const pausedRef=useRef(paused);
  const [error,setError]=useState('');
  callback.current=onScan;
  pausedRef.current=paused;
  useEffect(()=>{
    let scanner,active=true;
    const id=`volunteer-qr-${crypto.randomUUID()}`;
    holder.current.id=id;
    (async()=>{try{
      const {Html5Qrcode}=await import('html5-qrcode');
      if(!active)return;
      scanner=new Html5Qrcode(id,false);
      await scanner.start({facingMode:'environment'},{fps:10,qrbox:260},value=>{if(!pausedRef.current)callback.current(value);},()=>{});
    }catch(e){if(active)setError(e.message||'Camera could not start.');}})();
    return()=>{active=false;scanner?.stop().catch(()=>{});};
  },[]);
  return <div><div ref={holder} className="qr-reader"/>{error&&<p role="alert">{error}</p>}</div>;
}
