import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {villages} from '../villages';
import './village.css';

function VillageArt({id}){
  const winter=id==='default';
  return <svg aria-hidden="true" viewBox="0 0 64 50" shapeRendering="crispEdges">
    {id==='dune'?<>
      <path fill="#ed7748" d="M0 0h64v50H0z"/>
      <path fill="#ffb359" d="M0 15h64v35H0z"/>
      <circle cx="25" cy="19" r="11" fill="#fff0a0"/>
      <path fill="#ffd979" d="M0 17h16v1H0zm27 5h18v1H27zM4 11h9v1H4z"/>
      <path fill="#ba5133" d="M0 31l11-5 9 3 16-5 12 3 16-6v29H0z"/>
      <path fill="#552343" d="M29 34l6-15h10l5 9 3-5h5l5 12z"/>
      <path fill="#a84630" d="M29 34l6-15h4l-3 14zm19 0 5-11h2l-2 11z"/>
      <path fill="#ffda76" d="M36 22h8v1h-8zm4 6h2v5h-2zM0 28q16 0 36 9l28-5v18H0z"/>
      <path fill="#df693b" d="M0 29l29 8L0 42zm64 3L22 45l42-2z"/>
      <path fill="#752637" d="M0 46q14-8 39-3l25-5v12H0z"/>
      <path fill="#3c1b34" d="M16 37l2-5v-3h3v3l3 7h-3v2h-2v-2h-6zm5-6h6v1h-6z"/>
    </>:<>
      <path fill={winter?'#293b80':'#142038'} d="M0 0h64v50H0z"/>
      <circle cx="22" cy="20" r="14" fill={winter?'#6988db':'#167462'}/>
      <circle cx="22" cy="20" r="11" fill={winter?'#fff7da':'#83ffc0'}/>
      <path fill="#effffd" d="M5 8h1v1H5zm5 11h1v1h-1zm21-14h1v1h-1zm9 9h1v1h-1zm-23-9h1v1h-1zm42 12h1v1h-1z"/>
      <path fill={winter?'#638bd1':'#226161'} d="M0 27l9-5 9 7 11-6 12 7 12-8 11 4v24H0z"/>
      {winter?<>
        <path fill="#c5eeff" d="M0 36l32-4 32 6v12H0z"/>
        <path fill="#542e51" d="M9 29h15v11H9z"/>
        <path fill="#b03956" d="M5 32l11-11 12 11z"/>
        <path fill="#fff" d="M4 30l12-11 13 11h-5l-8-7-7 7zM0 40l29-2 17 5 18-1v8H0z"/>
        <path fill="#ffd55e" d="M12 33h4v4h-4zm6 0h3v6h-3z"/>
        {[ [43,16,1],[56,25,.65],[30,27,.6] ].map(([x,y,k])=><g key={x} transform={`translate(${x} ${y}) scale(${k})`}>
          <path fill="#124357" d="M0 0l7 10H4l5 7H6l6 8h-24l6-8h-3l5-7h-3z"/>
          <path fill="#e6fcff" d="M0 0l7 10-7-4-7 4zm0 9 9 8-9-4-9 4zm0 7 12 9-12-5-12 5z"/>
          <path fill="#ffc550" d="M-2-2h4v4h-4zm-3 17h2v2h-2zm9 6h2v2H4z"/>
        </g>)}
      </>:<>
        <path fill="#122037" d="M0 38l18-6 14 6 23-8 9-5v25H0z"/>
        {[ [18,20],[28,10],[44,16],[52,23] ].map(([x,y])=><g key={x} transform={`translate(${x} ${y})`}>
          <path fill="#0c1022" d="M0 0l5 11H3v16h-6V11h-2z"/>
          <path fill="#51867d" d="M0 1v10h-4zm-3 11h1v12h-1z"/>
          <path fill="#76ffba" d="M0 12h1v5H0zM0-2h1v3H0z"/>
        </g>)}
        <path fill="#091225" d="M21 39v-8l15-10 13 10v8l15-3v14H0V36z"/>
        <path fill="#42b794" d="M21 30l15-11 13 11-13-8zm10 10v-8l5-5 5 5v8z"/>
        <path fill="#a1ffd6" d="M34 40v-8l2-3 2 3v8zm-6 4 6-3h4l8 4-5-1-5-2z"/>
      </>}
    </>}
  </svg>;
}

function VillagePicker({value,onChange}){
  return <fieldset className="village-choice" aria-describedby="village-note">
    <legend>Choose your village</legend>
    <div className="village-options">
      {villages.map(v=><label key={v.id} data-world={v.id}>
        <input type="radio" name="village_theme" value={v.id} checked={value===v.id} onChange={()=>onChange(v.id)}/>
        <VillageArt id={v.id}/>
        <strong>{v.label}</strong>
      </label>)}
    </div>
    <p id="village-note">You can't change your village after creating your card.</p>
  </fieldset>;
}

export function Profile(){const {user,refresh}=useAuth();const [theme,setTheme]=useState('default');const [form,setForm]=useState(null);const [status,setStatus]=useState('');useEffect(()=>{api('/api/participants/me').then(r=>setForm(r.participant)).catch(e=>setStatus(e.message));},[]);if(!form)return <main className="center"><div className="panel">{status||'Loading profile…'}</div></main>;const firstRun=!user.onboardingCompleted&&!form.onboarding_completed;const set=(key,value)=>setForm({...form,[key]:value});async function save(e){e.preventDefault();setStatus('Saving…');try{await api('/api/participants/me',{method:'PATCH',body:JSON.stringify(firstRun?{...form,village_theme:theme}:form)});await refresh();setStatus('Profile saved.');}catch(error){setStatus(error.message);}}return <main className="shell narrow">{!firstRun&&<Link to="/">← Back to hub</Link>}<section className="panel"><p className="eyebrow">{firstRun?'FIRST LOGIN · PLAYER SETUP':'PLAYER CARD SETUP'}</p><h1>{firstRun?'Create your player card':'Build your networking profile'}</h1>{firstRun&&<p className="muted">Enter your name, choose a public handle, and add at least one professional link to enter the portal.</p>}<form onSubmit={save}>{firstRun&&<label>Name<input value={form.name||''} onChange={e=>set('name',e.target.value)} placeholder="Your name" required minLength="2" maxLength="100"/></label>}<label>Username<input value={form.username||''} onChange={e=>set('username',e.target.value.toLowerCase())} placeholder="your-name" required minLength="3" maxLength="30" pattern="([a-z0-9]|-){3,30}" title="Use 3–30 lowercase letters, numbers or hyphens"/></label><label>Bio (180 characters max)<textarea value={form.bio||''} onChange={e=>set('bio',e.target.value)} maxLength="180"/></label><label>GitHub URL<input type="url" maxLength="500" value={form.github_profile||''} onChange={e=>set('github_profile',e.target.value)} required={firstRun&&!form.linkedin_url&&!form.portfolio_url}/></label><label>LinkedIn URL<input type="url" maxLength="500" value={form.linkedin_url||''} onChange={e=>set('linkedin_url',e.target.value)} required={firstRun&&!form.github_profile&&!form.portfolio_url}/></label><label>Portfolio URL<input type="url" maxLength="500" value={form.portfolio_url||''} onChange={e=>set('portfolio_url',e.target.value)} required={firstRun&&!form.github_profile&&!form.linkedin_url}/></label>{firstRun&&<VillagePicker value={theme} onChange={setTheme}/>}{status&&<p role="status" className={status.includes('saved')?'success':'muted'}>{status}</p>}<button>{firstRun?'CREATE PLAYER CARD':'SAVE PLAYER CARD'}</button></form></section></main>}
