import {useEffect,useRef,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {ProgramPanel} from '../Program';
import {coderedBadgePath} from '../printedQr';

function destination(raw){
  const printed=coderedBadgePath(raw);
  if(printed)return printed;
  try{
    const url=new URL(raw,window.location.origin);
    if(url.origin!==window.location.origin)return null;
    const profile=url.pathname.match(/^\/p\/([a-z0-9_]{2,80})\/?$/i);
    if(profile)return `/p/${profile[1]}`;
  }catch{}
  return null;
}

export function QrScanner(){
  const navigate=useNavigate();
  const [enabled,setEnabled]=useState(false);
  const [visible,setVisible]=useState(!document.hidden);
  const [status,setStatus]=useState('Start the camera to scan a CodeRed badge QR.');
  const cameraQueue=useRef(Promise.resolve());

  useEffect(()=>{
    const onVisibility=()=>setVisible(!document.hidden);
    document.addEventListener('visibilitychange',onVisibility);
    return ()=>document.removeEventListener('visibilitychange',onVisibility);
  },[]);

  useEffect(()=>{
    if(!enabled)return;
    if(!visible){setStatus('Camera paused while this tab is in the background.');return;}
    let cancelled=false;
    let handled=false;
    let scanner;
    let started=false;
    function finish(text){
      if(cancelled||handled||document.hidden)return;
      const target=destination(text);
      if(!target){setStatus('This is not a CodeRed participant badge.');return;}
      handled=true;
      setEnabled(false);
      navigate(target);
    }

    setStatus('Requesting camera access…');
    // A permission prompt can outlive the page. Queue teardown behind startup
    // so even a late stream is stopped before another session can start.
    cameraQueue.current=cameraQueue.current.then(async()=>{
      try{
        const {Html5Qrcode}=await import('html5-qrcode');
        if(cancelled||document.hidden)return;
        scanner=new Html5Qrcode('qr-reader',false);
        await scanner.start({facingMode:'environment'},{fps:10,qrbox:(width,height)=>{
          const size=Math.floor(Math.min(width,height)*.72);
          return {width:size,height:size};
        },aspectRatio:1},finish,()=>{});
        started=true;
        if(!cancelled)setStatus('Point the camera at a CodeRed badge QR.');
      }catch(error){
        if(cancelled)return;
        setEnabled(false);
        setStatus(/permission|NotAllowedError/i.test(String(error))?'Camera permission was denied. Allow camera access in browser settings.':'Camera could not start. Use the phone camera app to scan the QR instead.');
      }
    });
    return ()=>{
      cancelled=true;
      cameraQueue.current=cameraQueue.current.then(async()=>{
        if(started)await scanner.stop();
      }).catch(()=>{});
    };
  },[enabled,visible,navigate]);

  function stop(){
    setEnabled(false);
    setStatus('Camera stopped.');
  }

  return <main className="shell narrow program-fit scanner-program">
    <header><div><h1>Scan a player badge</h1><p>Scan the QR code on the badge.</p></div><Link to="/network">Back to network</Link></header>
    <p className="notice" role="status">{status}</p>
    <ProgramPanel id="camera" className="scanner-panel">
      <div id="qr-reader" className="qr-reader"/>
      <div className="resource-actions"><button disabled={enabled} onClick={()=>setEnabled(true)}>START CAMERA</button><button className="secondary" disabled={!enabled} onClick={stop}>STOP</button></div>
    </ProgramPanel>
  </main>;
}
