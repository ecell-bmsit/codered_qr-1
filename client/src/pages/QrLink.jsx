import {useRef,useState} from 'react';
import {api} from '../api';
import {VolunteerQrCamera} from './VolunteerQrCamera';
import './village.css';

// One scan of any free printed QR links it to the signed-in participant.
export function QrLink({number,readNumber,claimPath,hint,invalid,onLinked}){
  const [scanning,setScanning]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const working=useRef(false);
  async function link(value){
    if(working.current)return;
    const scanned=readNumber(value);
    if(!scanned){setError(invalid);return;}
    working.current=true;
    setBusy(true);setError('');
    try{
      const result=await api(claimPath(scanned),{method:'POST'});
      navigator.vibrate?.(100);
      onLinked(result.badge);
    }catch(cause){setError(cause.message);}
    finally{working.current=false;setBusy(false);}
  }
  return <div className="profile-qr" role="group" aria-labelledby="profile-qr-title">
    <strong id="profile-qr-title">Your QR (required)</strong>
    {number?<p className="success" role="status">{number} is linked to you. Keep it with you for meals.</p>:<>
      <p className="muted">{hint} It will be linked to you automatically.</p>
      {error?<p className="error" role="alert">{error}</p>:busy&&<p role="status">Linking…</p>}
      {scanning?<VolunteerQrCamera onScan={link} paused={busy}/>:<button type="button" onClick={()=>setScanning(true)}>SCAN MY QR</button>}
    </>}
  </div>;
}
