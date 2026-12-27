import {useEffect,useId,useRef,useState} from 'react';
import QRCode from 'react-qr-code';
import {api} from '../api';
import {volunteerCardCode,volunteerCardUrl} from '../printedQr';
import {VolunteerQrCamera} from './VolunteerQrCamera';

export function UnlinkVolunteerQr({volunteer,onUnlinked}){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  async function unlink(){
    if(!window.confirm(`Unlink ${volunteer.cardCode} from ${volunteer.name}? The card can be assigned again.`))return;
    setBusy(true);
    setError('');
    try{
      const result=await api(`/api/volunteer/qr/${encodeURIComponent(volunteer.cardCode)}/checkin/unlink`,{
        method:'PATCH',body:JSON.stringify({volunteerId:volunteer.id})
      });
      onUnlinked(result.message);
    }catch(cause){setError(cause.message);}
    finally{setBusy(false);}
  }

  return <>
    <button type="button" className="secondary compact volunteer-qr-unlink" disabled={busy} onClick={unlink} aria-label={`Unlink QR from ${volunteer.name}`}>
      {busy?'Unlinking…':'Unlink QR'}
    </button>
    {error&&<p className="error" role="alert">{error}</p>}
  </>;
}

export function VolunteerCheckin({onAssigned,volunteerId}){
  const titleId=useId();
  const working=useRef(false);
  const qrImage=useRef(null);
  const [volunteers,setVolunteers]=useState(null);
  const [open,setOpen]=useState(Boolean(volunteerId));
  const [attempt,setAttempt]=useState(0);
  const [query,setQuery]=useState('');
  const [selectedId,setSelectedId]=useState('');
  const [scanning,setScanning]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const selected=volunteers?.find(person=>person.id===(volunteerId||selectedId));
  const needle=query.trim().toLowerCase();
  const matches=(volunteers||[]).filter(person=>`${person.id} ${person.name}`.toLowerCase().includes(needle));

  useEffect(()=>{
    if(!open)return;
    let active=true;
    api('/api/volunteer/checkin').then(({volunteers})=>{
      if(active)setVolunteers(volunteers);
    }).catch(cause=>{
      if(active)setError(cause.message);
    });
    return()=>{active=false;};
  },[open,attempt]);

  async function assign(value){
    if(working.current||!selected||selected.cardCode)return;
    const code=volunteerCardCode(value);
    if(!code){setScanning(false);setError('Scan a printed volunteer card numbered vol001–vol070.');return;}
    working.current=true;
    setBusy(true);setError('');setNotice('');
    try{
      const {volunteer}=await api(`/api/volunteer/qr/${code}/checkin`,{method:'PUT',body:JSON.stringify({volunteerId:selected.id})});
      setVolunteers(current=>current.map(person=>person.id===volunteer.id?volunteer:person));
      setNotice(`${volunteer.cardCode} assigned to ${volunteer.name} (${volunteer.id}).`);
      setQuery('');setSelectedId('');
      onAssigned?.(volunteer);
    }catch(cause){setError(cause.message);await loadAfterConflict(cause);}
    finally{working.current=false;setBusy(false);setScanning(false);}
  }

  async function loadAfterConflict(cause){
    if(cause.status!==409)return;
    try{const result=await api('/api/volunteer/checkin');setVolunteers(result.volunteers);}catch{}
  }

  async function downloadQr(){
    if(!qrImage.current||!selected?.cardCode)return;
    setError('');
    const svg=new XMLSerializer().serializeToString(qrImage.current);
    const source=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{
      const image=new Image();
      image.src=source;
      await image.decode();

      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1024;
      const context=canvas.getContext('2d');
      context.fillStyle='#fff';
      context.fillRect(0,0,1024,1024);
      context.imageSmoothingEnabled=false;
      context.drawImage(image,128,128,768,768);

      const link=document.createElement('a');
      link.href=canvas.toDataURL('image/png');
      link.download=`${selected.id}-${selected.cardCode}.png`;
      link.click();
    }catch{
      setError('Could not download the QR code. Please try again.');
    }finally{
      URL.revokeObjectURL(source);
    }
  }

  return <section className="panel volunteer-badge" aria-labelledby={titleId}>
    <h2 id={titleId}>{selected&&volunteerId?selected.name:'Volunteer check-in'}</h2>
    {!open?<button type="button" onClick={()=>setOpen(true)}>Assign volunteer QR</button>:<>
      {!volunteerId&&<p>Select the volunteer receiving the card, then scan an available volunteer QR.</p>}
      {error&&<p className="error" role="alert">{error}</p>}
      {notice&&<p className="notice" role="status">{notice}</p>}
      {volunteers===null?(error?<button type="button" onClick={()=>{setError('');setAttempt(value=>value+1);}}>Retry roster</button>:<p role="status">Loading volunteer roster…</p>):volunteerId&&!selected?<p>No volunteer found with ID {volunteerId}.</p>:<>
        {volunteerId?<p>{volunteerId} · {selected.cardCode?`QR ${selected.cardCode}`:'No QR assigned'}</p>:<>
          <label>Find by name or volunteer ID
            <input value={query} disabled={scanning||busy} onChange={event=>{setQuery(event.target.value);setSelectedId('');}}/>
          </label>
          <label>Volunteer
            <select value={selectedId} disabled={scanning||busy} onChange={event=>{setSelectedId(event.target.value);setError('');}}>
              <option value="">{matches.length?'Select a volunteer':'No matching volunteers'}</option>
              {matches.map(person=><option key={person.id} value={person.id}>{person.id} · {person.name}{person.cardCode?` · ${person.cardCode}`:''}</option>)}
            </select>
          </label>
        </>}
        {volunteerId&&selected.cardCode&&<>
          <div className="volunteer-record-qr">
            <QRCode ref={qrImage} size={192} level="M" value={volunteerCardUrl(selected.cardCode)} title={`Volunteer QR card ${selected.cardCode}`} role="img"/>
          </div>
          <button type="button" className="secondary volunteer-qr-download" onClick={downloadQr}>Download QR code</button>
          <UnlinkVolunteerQr volunteer={selected} onUnlinked={message=>{
            setVolunteers(current=>current.map(person=>person.id===selected.id?{...person,cardCode:null}:person));
            setError('');setNotice(message);
          }}/>
        </>}
        {!volunteerId&&selected?.cardCode&&<p>{selected.name} already has card {selected.cardCode}.</p>}
        {!selected?.cardCode&&
          <button type="button" disabled={!selected||busy} onClick={()=>{setError('');setScanning(value=>!value);}}>
            {busy?'Assigning…':scanning?'Cancel scan':volunteerId?'Scan volunteer QR':'Scan selected volunteer’s QR'}
          </button>}
        {scanning&&<VolunteerQrCamera onScan={assign} paused={busy}/>}
      </>}
    </>}
  </section>;
}
