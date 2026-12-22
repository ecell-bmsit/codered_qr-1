import {useEffect,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {ScreenWait} from '../PortalTV';
import './village.css';

function handleFromName(name){
  return String(name||'').trim().split(/[\s._-]+/).map(part=>part.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'')).filter(Boolean).join('_').slice(0,80);
}

export function Profile(){
  const navigate=useNavigate();
  const {user,refresh}=useAuth();
  const [form,setForm]=useState(null);
  const [status,setStatus]=useState('');
  useEffect(()=>{api('/api/participants/me').then(r=>setForm(r.participant)).catch(e=>setStatus(e.message));},[]);
  if(!form&&!status)return <ScreenWait/>;
  if(!form)return <main className="channel tv-wait" aria-busy={!status}><p role={status?'alert':'status'}>{status||'Loading profile…'}</p></main>;
  const firstRun=!user.onboardingCompleted&&!form.onboarding_completed;
  const handle=handleFromName(form.name)||form.username||'';
  const set=(key,value)=>setForm({...form,[key]:value});
  async function save(e){
    e.preventDefault();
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
      <p className="eyebrow">FIRST LOGIN · PLAYER SETUP</p>
      <h1>Create your player card</h1>
      {firstRun&&<p className="muted">Your name and handle are set automatically. Add a bio or links if you like; you can also add them later.</p>}
      <form className="profile-form" onSubmit={save}>
        <label>Name<input value={form.name||''} readOnly aria-readonly="true"/></label>
        <label>Handle<input value={handle} readOnly aria-readonly="true" aria-describedby="handle-note" title="Your handle is created from your name and cannot be edited"/><small id="handle-note" className="muted">Locked. Built from your name as firstname_middlename_lastname.</small></label>
        <label>Bio<small className="muted">{(form.bio||'').length}/180</small><textarea rows="3" value={form.bio||''} onChange={e=>set('bio',e.target.value)} maxLength="180"/></label>
        <label>GitHub URL (optional)<input type="url" maxLength="500" value={form.github_profile||''} onChange={e=>set('github_profile',e.target.value)}/></label>
        <label>LinkedIn URL (optional)<input type="url" maxLength="500" value={form.linkedin_url||''} onChange={e=>set('linkedin_url',e.target.value)}/></label>
        <label>Portfolio URL (optional)<input type="url" maxLength="500" value={form.portfolio_url||''} onChange={e=>set('portfolio_url',e.target.value)}/></label>
        {status&&<p role="status" className={status.includes('saved')?'success':'muted'}>{status}</p>}
        <button>{firstRun?'CREATE PLAYER CARD':'SAVE PLAYER CARD'}</button>
      </form>
    </section>
  </main>;
}
