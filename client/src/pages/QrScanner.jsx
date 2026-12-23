import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ProgramPanel} from '../Program';
import {coderedBadgePath} from '../printedQr';

function destination(raw){
  const printed=coderedBadgePath(raw);
  if(printed)return printed;
  try{
    const url=new URL(raw,window.location.origin);
    const badge=url.pathname.match(/^\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/);
    if(badge)return `/nfc/t/${badge[1]}`;
    const profile=url.pathname.match(/^\/p\/([a-z0-9_]{2,80})\/?$/i);
    if(profile)return `/p/${profile[1]}`;
  }catch{}
  return null;
}

export function QrScanner(){
  const navigate=useNavigate();
  const scanner=useRef(null);
  const running=useRef(false);
  const handled=useRef(false);
  const nfcAbort=useRef(null);
  const resume=useRef(false);
  const startRef=useRef(null);
  const [status,setStatus]=useState('Start the camera to scan a CodeRed badge QR.');
  const [busy,setBusy]=useState(false);
  const [nfcActive,setNfcActive]=useState(false);
  const [mode,setMode]=useState('camera');

  async function getScanner(){
    if(!scanner.current){
      const {Html5Qrcode}=await import('html5-qrcode');
      scanner.current=new Html5Qrcode('qr-reader',false);
    }
    return scanner.current;
  }

  async function finish(text){
    if(handled.current)return false;
    const target=destination(text);
    if(!target){setStatus('This is not a CodeRed participant badge.');return false;}
    handled.current=true;
    nfcAbort.current?.abort();
    if(running.current&&scanner.current){running.current=false;await scanner.current.stop().catch(()=>{});}
    navigate(target);
    return true;
  }

  function stopNfc(){
    nfcAbort.current?.abort();
    nfcAbort.current=null;
    setNfcActive(false);
  }

  async function startNfc(){
    handled.current=false;
    setBusy(true);
    try{
      const reader=new window.NDEFReader();
      const controller=new AbortController();
      nfcAbort.current=controller;
      await reader.scan({signal:controller.signal});
      setNfcActive(true);
      setStatus('Ready — hold the badge to the back of your phone.');
      reader.onreadingerror=()=>setStatus('Could not read that tag. Try holding it still, or use the camera.');
      reader.onreading=async({message})=>{
        const decoder=new TextDecoder();
        for(const record of message.records){
          if(record.recordType==='url'||record.recordType==='absolute-url'||record.recordType==='text'){
            if(await finish(decoder.decode(record.data)))return;
          }
        }
        setStatus('This is not a CodeRed participant badge.');
      };
    }catch(error){
      nfcAbort.current=null;
      setMode('camera');
      setStatus(error?.name==='NotAllowedError'?'NFC permission was denied. Scan the badge QR instead.':'NFC could not start. Scan the badge QR instead.');
    }finally{setBusy(false);}
  }

  async function start(){
    setBusy(true);
    setStatus('Requesting camera access…');
    handled.current=false;
    try{
      const active=await getScanner();
      await active.start({facingMode:'environment'},{fps:10,qrbox:(width,height)=>{
        const size=Math.floor(Math.min(width,height)*.72);
        return {width:size,height:size};
      },aspectRatio:1},finish,()=>{});
      running.current=true;
      setStatus('Point the camera at a CodeRed badge QR.');
    }catch(error){
      setStatus(error?.message?.includes('Permission')?'Camera permission was denied. Allow camera access in browser settings.':'Camera could not start. Use the phone camera app to scan the QR instead.');
    }finally{setBusy(false);}
  }
  startRef.current=start;

  async function stop(){
    resume.current=false;
    if(!running.current||!scanner.current)return;
    setBusy(true);
    try{running.current=false;await scanner.current.stop();setStatus('Camera stopped.');}
    catch{setStatus('Camera already stopped.');}
    finally{setBusy(false);}
  }

  useEffect(()=>{
    const onVisibility=async()=>{
      if(document.hidden){
        if(running.current&&scanner.current){
          resume.current=true;
          running.current=false;
          await scanner.current.stop().catch(()=>{});
          setStatus('Camera paused while this tab is in the background.');
        }
        return;
      }
      if(resume.current){
        resume.current=false;
        startRef.current?.();
      }
    };
    document.addEventListener('visibilitychange',onVisibility);
    return()=>{
      document.removeEventListener('visibilitychange',onVisibility);
      nfcAbort.current?.abort();
      const active=scanner.current;
      if(running.current&&active){running.current=false;active.stop().catch(()=>{});}
    };
  },[]);

  return <main className="shell narrow program-fit scanner-program">
    <header><div><h1>Scan a player badge</h1><p>Scan the QR code on the badge.</p></div><Link to="/network">Back to network</Link></header>
    <p className="notice" role="status">{status}</p>
    <ProgramPanel id={mode} className="scanner-panel">
      {mode==='camera'&&<div id="qr-reader" className="qr-reader"/>}
      {mode==='camera'
        ?<div className="resource-actions"><button disabled={busy||running.current} onClick={start}>START CAMERA</button><button className="secondary" disabled={busy||!running.current} onClick={stop}>STOP</button></div>
        :<div className="resource-actions"><button disabled={busy||nfcActive} onClick={startNfc}>START NFC SCAN</button><button className="secondary" disabled={busy||!nfcActive} onClick={stopNfc}>STOP</button></div>}
    </ProgramPanel>
  </main>;
}
