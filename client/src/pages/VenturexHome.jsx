import {useEffect,useState} from 'react';
import {Link,Navigate,useNavigate} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {Icon,Readout} from '../arcade';
import {ProgramTabs} from '../Program';
import {readVenturexCache,rememberVenturexHome} from '../venturexCache';
import {venturexBadgeNumber} from '../printedQr';
import {QrLink} from './QrLink';

export function VenturexHome(){
  const {user}=useAuth();
  const [profile,setProfile]=useState(null);
  const [stats,setStats]=useState(()=>readVenturexCache(user.userId)?.stats||null);
  useEffect(()=>{
    let active=true;
    const cached=readVenturexCache(user.userId);
    setProfile(null);
    setStats(cached?.stats||null);
    api('/api/venturex/me').then(({participant})=>{if(active)setProfile(participant);}).catch(()=>{});
    api('/api/venturex/network/stats').then(next=>{if(active){setStats(next);rememberVenturexHome(user.userId,{stats:next});}}).catch(()=>{});
    return()=>{active=false;};
  },[user.userId]);
  if(profile&&profile.onboarding_completed!==true)return <Navigate to="/venturex/profile" replace/>;
  const name=profile?.name||user.name||'Player';
  return <main className="channel tv-home arc-profile">
    <div className="arc-id"><div className="arc-id-text"><h1 title={name}>{name}</h1><p>{profile?.username?`@${profile.username}`:'Player profile'} / ID {profile?.participant_id||user.participantId}</p></div></div>
    <dl className="player-stats">
      <Readout label="Team">{profile?.team_id||'Not assigned'}</Readout>
      <Readout label="Track">{profile?.track||'Not assigned'}</Readout>
      <Readout label="Hall">{profile?.hall||'Not assigned'}</Readout>
      <Readout label="Seat">{profile?.seat_number||'Not assigned'}</Readout>
    </dl>
    <nav aria-label="Player actions">
      <Link to="/venturex/network" className="is-selected"><Icon name="people"/> Meet other players</Link>
      <Link to="/venturex/pass"><Icon name="pass"/> My event pass</Link>
      <Link to="/venturex/event"><Icon name="schedule"/> Event info</Link>
    </nav>
    {stats&&<p>{stats.connectionsMade} connections · {stats.profileViews} profile views</p>}
  </main>;
}

const menuSections=[
  {title:'Event essentials',tools:[
    ['/venturex/event','schedule','Event info'],['/venturex/map','map','Campus map'],
    ['/venturex/operations','help','Help & announcements'],['/venturex/wifi','wifi','Wi-Fi ID & password'],
    ['/venturex/pass','pass','My event pass'],['/venturex/seating','map','Seating']
  ]},
  {title:'Player tools',tools:[
    ['/venturex/scan','scan','Scan player QR'],['/venturex/network','people','Network'],
    ['/venturex/profile','edit','My player card']
  ]}
];
export function VenturexMenu(){
  const {logout}=useAuth();
  const [section,setSection]=useState('event-essentials');
  return <main className="channel tv-options program-fit">
    <header><h1>Event menu</h1><button className="menu-logout" onClick={logout}><Icon name="exit"/> Log out</button></header>
    <ProgramTabs label="Menu sections" value={section} onChange={setSection} tabs={menuSections.map(({title})=>({id:title.toLowerCase().replaceAll(' ','-'),label:title}))}/>
    <nav aria-label="Event tools">{menuSections.map(({title,tools})=><section key={title} hidden={title.toLowerCase().replaceAll(' ','-')!==section} id={`panel-${title.toLowerCase().replaceAll(' ','-')}`} role="tabpanel" aria-labelledby={`tab-${title.toLowerCase().replaceAll(' ','-')}`}>{tools.map(([to,icon,label])=><Link key={to} to={to}><Icon name={icon}/>{label}</Link>)}</section>)}</nav>
  </main>;
}

function handleFromName(name){return String(name||'').trim().split(/[\s._-]+/).map(part=>part.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'')).filter(Boolean).join('_').slice(0,80);}
export function VenturexProfile(){
  const {user,refresh}=useAuth();
  const navigate=useNavigate();
  const [form,setForm]=useState(null);
  const [status,setStatus]=useState('');
  const [saving,setSaving]=useState(false);
  const [badge,setBadge]=useState(null);
  function loadProfile(){setStatus('');Promise.all([api('/api/venturex/me'),api('/api/venturex/pass')]).then(([me,pass])=>{setBadge(pass.badge);setForm(me.participant);}).catch(error=>setStatus(error.message));}
  useEffect(()=>{loadProfile();},[]);
  if(!form)return <main className="channel tv-wait"><p role={status?'alert':'status'}>{status||'Loading profile…'}</p>{status&&<button type="button" onClick={loadProfile}>Retry loading</button>}</main>;
  const firstRun=!user.onboardingCompleted&&!form.onboarding_completed;
  const handle=handleFromName(form.name)||form.username||'';
  const set=(key,value)=>setForm({...form,[key]:value});
  async function save(event){event.preventDefault();if(firstRun&&!badge){setStatus('Scan your VentureX QR first.');return;}setSaving(true);setStatus('Saving…');try{await api('/api/venturex/me',{method:'PATCH',body:JSON.stringify({bio:form.bio||'',linkedin_url:form.linkedin_url||'',portfolio_url:form.portfolio_url||''})});await refresh();navigate('/venturex',{replace:true});}catch(error){setStatus(error.message);}finally{setSaving(false);}}
  return <main className="shell narrow"><section className="panel"><h1>{firstRun?'Create your player card':'Edit your player card'}</h1>{firstRun&&<p className="muted">Scan your QR to finish. Your name and handle are set automatically. Add a bio or links if you like; you can also add them later.</p>}<form className="profile-form" onSubmit={save}>
    <label>Name<input value={form.name||''} readOnly aria-readonly="true" aria-describedby="name-note"/><small id="name-note" className="muted">Fixed to {form.email||'your registered email'}. If it is wrong, ask the help desk.</small></label>
    <label>Handle<input value={handle} readOnly aria-readonly="true" aria-describedby="handle-note"/><small id="handle-note" className="muted">Locked. Built from your name as firstname_middlename_lastname.</small></label>
    <label>Bio<small className="muted">{(form.bio||'').length}/180</small><textarea rows="3" value={form.bio||''} onChange={event=>set('bio',event.target.value)} maxLength="180"/></label>
    <label>LinkedIn URL (optional)<input type="url" maxLength="500" value={form.linkedin_url||''} onChange={event=>set('linkedin_url',event.target.value)}/></label>
    <label>Portfolio URL (optional)<input type="url" maxLength="500" value={form.portfolio_url||''} onChange={event=>set('portfolio_url',event.target.value)}/></label>
    <QrLink number={badge?.badgeId} readNumber={venturexBadgeNumber} claimPath={code=>`/api/venturex/qr/${code}/claim`} hint="Take any unused VentureX QR and scan it." invalid="That is not a VentureX QR. Scan one with a VX26 number." onLinked={value=>{setBadge(value);setStatus('');}}/>
    {status&&<p role="status" className="muted">{status}</p>}<button disabled={saving}>{saving?'SAVING…':firstRun?'CREATE PLAYER CARD':'SAVE PLAYER CARD'}</button>
  </form></section></main>;
}
