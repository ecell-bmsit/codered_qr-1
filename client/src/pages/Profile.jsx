import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {ScreenWait} from '../PortalTV';
import {coderedBadgeNumber} from '../printedQr';
import {VolunteerQrCamera} from './VolunteerQrCamera';
import './village.css';

function handleFromName(name){
  return String(name||'').trim().split(/[\s._-]+/).map(part=>part.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'')).filter(Boolean).join('_').slice(0,80);
}

// One scan of any free QR from the team's packet links it to this participant.
function QrLink({badge,onLinked}){
  const [scanning,setScanning]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const working=useRef(false);
  async function link(value){
    if(working.current)return;
    const number=coderedBadgeNumber(value);
    if(!number){setError('That is not a CodeRed QR. Scan one from your team’s packet.');return;}
    working.current=true;
    setBusy(true);setError('');
    try{
      const result=await api(`/api/qr/${number}/claim`,{method:'POST'});
      navigator.vibrate?.(100);
      onLinked(result.badge);
    }catch(cause){setError(cause.message);}
    finally{working.current=false;setBusy(false);}
  }
  return <div className="profile-qr" role="group" aria-labelledby="profile-qr-title">
    <strong id="profile-qr-title">Your QR (required)</strong>
    {badge?<p className="success" role="status">{badge.badgeNumber} is linked to you. Keep it with you for meals.</p>:<>
      <p className="muted">Take any one QR from your team’s packet and scan it. It will be linked to you automatically.</p>
      {error?<p className="error" role="alert">{error}</p>:busy&&<p role="status">Linking…</p>}
      {scanning?<VolunteerQrCamera onScan={link} paused={busy}/>:<button type="button" onClick={()=>setScanning(true)}>SCAN MY QR</button>}
    </>}
  </div>;
}

export function Profile(){
  const navigate=useNavigate();
  const {user,refresh}=useAuth();
  const [form,setForm]=useState(null);
  const [status,setStatus]=useState('');
  const [badge,setBadge]=useState(null);
  useEffect(()=>{Promise.all([api('/api/participants/me'),api('/api/qr/mine')]).then(([me,mine])=>{setBadge(mine.badge);setForm(me.participant);}).catch(e=>setStatus(e.message));},[]);
  if(!form&&!status)return <ScreenWait/>;
  if(!form)return <main className="channel tv-wait" aria-busy={!status}><p role={status?'alert':'status'}>{status||'Loading profile…'}</p></main>;
  const firstRun=!user.onboardingCompleted&&!form.onboarding_completed;
  const handle=handleFromName(form.name)||form.username||'';
  const set=(key,value)=>setForm({...form,[key]:value});
  async function save(e){
    e.preventDefault();
    if(firstRun&&!badge){setStatus('Scan a QR from your team’s packet first.');return;}
    setStatus('Saving…');
    try{
      const {username,name, ...card}=form;
      await api('/api/participants/me',{method:'PATCH',body:JSON.stringify(card)});
      await refresh();
      if(firstRun){navigate('/portal-guide',{replace:true});return;}
      setStatus('Profile saved.');
    }catch(error){setStatus(error.message);}
  }
  return <main className="shell narrow">
    <section className="panel">
      <p className="eyebrow">{firstRun?'FIRST LOGIN · PLAYER SETUP':'YOUR PLAYER CARD'}</p>
      <h1>{firstRun?'Create your player card':'Edit your player card'}</h1>
      {firstRun&&<p className="muted">Scan your QR to finish. Your name and handle are set automatically. Add a bio or links if you like; you can also add them later.</p>}
      <form className="profile-form" onSubmit={save}>
        <label>Name<input value={form.name||''} readOnly aria-readonly="true" aria-describedby="name-note"/><small id="name-note" className="muted">Fixed to {form.email||'your registered email'}. If it is wrong, ask the help desk.</small></label>
        <label>Handle<input value={handle} readOnly aria-readonly="true" aria-describedby="handle-note" title="Your handle is created from your name and cannot be edited"/><small id="handle-note" className="muted">Locked. Built from your name as firstname_middlename_lastname.</small></label>
        <label>Bio<small className="muted">{(form.bio||'').length}/180</small><textarea rows="3" value={form.bio||''} onChange={e=>set('bio',e.target.value)} maxLength="180"/></label>
        <label>GitHub URL (optional)<input type="url" maxLength="500" value={form.github_profile||''} onChange={e=>set('github_profile',e.target.value)}/></label>
        <label>LinkedIn URL (optional)<input type="url" maxLength="500" value={form.linkedin_url||''} onChange={e=>set('linkedin_url',e.target.value)}/></label>
        <label>Portfolio URL (optional)<input type="url" maxLength="500" value={form.portfolio_url||''} onChange={e=>set('portfolio_url',e.target.value)}/></label>
        <QrLink badge={badge} onLinked={value=>{setBadge(value);setStatus('');}}/>
        {status&&<p role="status" className={status.includes('saved')?'success':'muted'}>{status}</p>}
        <button>{firstRun?'CREATE PLAYER CARD':'SAVE PLAYER CARD'}</button>
      </form>
    </section>
  </main>;
}
