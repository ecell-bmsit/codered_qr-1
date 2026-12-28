import {useEffect,useRef,useState} from 'react';

let libraryPromise;
// Set when BarcodeDetector exists but cannot decode, so later scans go straight to the library.
let nativeBroken=false;
const MAX_DETECT_FAILURES=5;
function loadScannerLibrary(){
  libraryPromise??=import('html5-qrcode');
  return libraryPromise;
}

export function preloadVolunteerQrCamera(){
  if(typeof window==='undefined')return Promise.resolve();
  return nativeDetectorSupported().then(supported=>supported?undefined:loadScannerLibrary()).catch(()=>{});
}

// Some browsers expose BarcodeDetector without a working QR decoder behind it.
async function nativeDetectorSupported(){
  try{
    if(nativeBroken||!('BarcodeDetector' in window))return false;
    return (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code');
  }catch{
    return false;
  }
}

function cameraErrorMessage(cause){
  const text=`${cause?.name||''} ${cause?.message||cause||''}`;
  return /NotAllowedError|permission/i.test(text)
    ?'Camera permission was denied. Allow camera access for this site, then retry.'
    :cause?.message||'Camera could not start. Tap Retry camera.';
}

function stopStream(stream){
  stream?.getTracks?.().forEach(track=>track.stop());
}

export function VolunteerQrCamera({onScan,paused=false}){
  const id=useRef(`volunteer-qr-${crypto.randomUUID()}`);
  const libraryId=useRef(`volunteer-qr-lib-${crypto.randomUUID()}`);
  const video=useRef(null);
  const callback=useRef(onScan);
  const pausedRef=useRef(paused);
  const lastRead=useRef({});
  const scanner=useRef(null);
  const native=useRef(null);
  const starting=useRef(false);
  const startPromise=useRef(null);
  const stopping=useRef(Promise.resolve());
  const generation=useRef(0);
  const mounted=useRef(false);
  const [state,setState]=useState('idle');
  const [error,setError]=useState('');
  const [nativePreview,setNativePreview]=useState(false);
  useEffect(()=>{
    if(state==='running')document.getElementById(id.current)?.closest('.volunteer-shell .volunteer-qr-camera')?.scrollIntoView({block:'nearest'});
  },[state]);
  callback.current=onScan;
  pausedRef.current=paused;

  function emit(value,version){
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
  }

  async function startNative(version){
    const stream=await navigator.mediaDevices.getUserMedia({
      audio:false,
      video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}
    });
    if(!mounted.current||document.hidden||version!==generation.current){
      stopStream(stream);
      return false;
    }
    const preview=video.current;
    if(!preview){
      stopStream(stream);
      throw new Error('Camera preview is not ready.');
    }
    preview.srcObject=stream;
    preview.setAttribute('playsinline','true');
    setNativePreview(true);
    try{await preview.play();}
    catch(cause){
      stopStream(stream);
      preview.srcObject=null;
      throw cause;
    }
    const detector=new window.BarcodeDetector({formats:['qr_code']});
    let timer=0;
    let busy=false;
    let failures=0;
    const tick=async()=>{
      if(version!==generation.current||!native.current)return;
      if(!busy&&preview.readyState>=2){
        busy=true;
        try{
          const codes=await detector.detect(preview);
          failures=0;
          const value=codes.find(code=>code.rawValue)?.rawValue;
          if(value)emit(value,version);
        }catch{failures++;}
        busy=false;
        if(failures>=MAX_DETECT_FAILURES&&version===generation.current){
          nativeBroken=true;
          suspend();
          start();
          return;
        }
      }
      if(version===generation.current&&native.current)timer=window.setTimeout(tick,80);
    };
    native.current={
      stop:async()=>{
        window.clearTimeout(timer);
        stopStream(stream);
        if(preview.srcObject===stream)preview.srcObject=null;
      }
    };
    setNativePreview(true);
    tick();
    return true;
  }

  async function startLibrary(version){
    const {Html5Qrcode,Html5QrcodeSupportedFormats}=await loadScannerLibrary();
    if(!mounted.current||document.hidden||version!==generation.current)return false;
    const instance=new Html5Qrcode(libraryId.current,{
      verbose:false,
      formatsToSupport:[Html5QrcodeSupportedFormats.QR_CODE],
      useBarCodeDetectorIfSupported:true
    });
    await instance.start({facingMode:'environment'},{
      fps:15,
      disableFlip:true,
      videoConstraints:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},
      qrbox:(width,height)=>{
        const side=Math.max(80,Math.floor(Math.min(width,height)*0.7));
        return {width:side,height:side};
      }
    },value=>emit(value,version),()=>{});
    if(!mounted.current||document.hidden||version!==generation.current){
      await instance.stop();
      return false;
    }
    scanner.current=instance;
    setNativePreview(false);
    return true;
  }

  function start(){
    if(!mounted.current||document.hidden||starting.current||scanner.current||native.current)return;
    const version=++generation.current;
    starting.current=true;
    setState('starting');setError('');
    const priorStop=stopping.current;
    startPromise.current=(async()=>{
      try{
        await priorStop;
        if(!mounted.current||document.hidden||version!==generation.current)return;
        let started=false;
        if(await nativeDetectorSupported()){
          try{
            started=await startNative(version);
            if(!started)return;
          }catch(cause){
            if(cause?.name==='NotAllowedError')throw cause;
            started=false;
          }
        }
        if(!started)started=await startLibrary(version);
        if(started&&mounted.current&&version===generation.current)setState('running');
      }catch(cause){
        try{await native.current?.stop();}catch{}
        native.current=null;
        try{await scanner.current?.stop();}catch{}
        scanner.current=null;
        if(mounted.current&&version===generation.current){
          setNativePreview(false);
          setState('error');
          setError(cameraErrorMessage(cause));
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
    const live=native.current;
    scanner.current=null;
    native.current=null;
    if(mounted.current){
      setNativePreview(false);
      setState('idle');
    }
    stopping.current=Promise.allSettled([startPromise.current,active?.stop(),live?.stop()]).then(()=>{});
  }

  useEffect(()=>{
    mounted.current=true;
    preloadVolunteerQrCamera();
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
    <div id={id.current} className="qr-reader" style={{minHeight:240}}>
      <video ref={video} className={nativePreview?'qr-native-preview':'qr-native-preview is-hidden'} muted playsInline autoPlay/>
      <div id={libraryId.current} className={nativePreview?'qr-library-preview is-hidden':'qr-library-preview'}/>
      {nativePreview&&state==='running'&&<div className="qr-scan-frame" aria-hidden="true"/>}
    </div>
    {state!=='running'&&<button type="button" disabled={state==='starting'} onClick={start}>{state==='starting'?'OPENING CAMERA…':'RETRY CAMERA'}</button>}
    {error&&<p role="alert" className="error">{error}</p>}
  </div>;
}
