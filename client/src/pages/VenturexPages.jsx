import {useEffect,useState} from 'react';
import {Link,useNavigate,useParams} from 'react-router-dom';
import {api} from '../api';
import {venturexBadgePath} from '../printedQr';
import {VolunteerQrCamera} from './VolunteerQrCamera';

export function VenturexPass(){
  const [badge,setBadge]=useState(undefined);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/venturex/pass').then(body=>setBadge(body.badge)).catch(cause=>setError(cause.message));},[]);
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Event pass</h1></div><Link to="/venturex">Back</Link></header>
    {error&&<p role="alert">{error}</p>}
    {badge===undefined&&!error&&<p role="status">Checking badge…</p>}
    {badge===null&&<p>No VentureX badge is assigned yet. Visit the registration desk.</p>}
    {badge&&<section className="panel"><h2>{badge.badgeId}</h2><p>Show this QR number at meals and help desks.</p><Link to={badge.path}>Open badge page</Link></section>}
  </main>;
}

export function VenturexScan(){
  const navigate=useNavigate();
  const [message,setMessage]=useState('Scan a VentureX participant QR.');
  async function inspect(value){
    const path=venturexBadgePath(value);
    if(!path){setMessage('Scan a VentureX participant QR.');return;}
    navigate(path);
  }
  return <main className="shell narrow venturex-scan"><header><div><p className="eyebrow">VENTUREX 26 · NETWORK</p><h1>Scan a badge</h1><p>Point your camera at another player’s VentureX QR code.</p></div><Link to="/venturex/network">Back to network</Link></header>
    <section className="venturex-scan-card" aria-label="Badge scanner">
      <div className="venturex-scan-heading"><span className="venturex-scan-live" aria-hidden="true"/><span>Camera scanner</span></div>
      <VolunteerQrCamera onScan={inspect}/>
      <p className="venturex-scan-status" role="status">{message}</p>
    </section>
  </main>;
}

export function VenturexNetwork(){
  const [stats,setStats]=useState(null);
  const [connections,setConnections]=useState(null);
  const [target,setTarget]=useState('');
  const [error,setError]=useState('');
  const [acting,setActing]=useState('');
  const [opening,setOpening]=useState(false);
  useEffect(()=>{
    Promise.all([api('/api/venturex/network/stats'),api('/api/venturex/network/connections')]).then(([nextStats,nextConnections])=>{
      setStats(nextStats);setConnections(nextConnections.connections||[]);
    }).catch(cause=>setError(cause.message));
  },[]);
  async function respond(person,action){
    setActing(person.id);setError('');
    try{
      await api(`/api/venturex/network/requests/${person.id}/${action}`,{method:'POST'});
      setConnections(list=>action==='accept'?list.map(item=>item.id===person.id?{...item,status:'friends',mutual:true}:item):list.filter(item=>item.id!==person.id));
    }catch(cause){setError(cause.message);}finally{setActing('');}
  }
  async function open(event){
    event.preventDefault();setError('');setOpening(true);
    const raw=target.trim();
    if(!raw)return;
    try{
      const badge=venturexBadgePath(raw);
      if(badge)return window.location.assign(badge);
      try{
        const url=new URL(raw,window.location.origin);
        const profile=url.pathname.match(/^\/venturex\/p\/([^/]+)\/?$/);
        if(profile){
          await api(`/api/venturex/network/profiles/${encodeURIComponent(profile[1])}/scan`,{method:'POST'});
          return window.location.assign(`/venturex/p/${encodeURIComponent(profile[1])}`);
        }
      }catch{}
      const username=raw.replace(/^@/,'');
      await api(`/api/venturex/network/profiles/${encodeURIComponent(username)}/scan`,{method:'POST'});
      window.location.assign(`/venturex/p/${encodeURIComponent(username)}`);
    }catch(cause){setError(cause.message);setOpening(false);}
  }
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Network</h1></div><Link to="/venturex">Back</Link></header>
    {error&&<p role="alert">{error} <button type="button" className="secondary" onClick={()=>window.location.reload()}>Retry</button></p>}
    {stats&&<p>{stats.connectionsMade} connections · {stats.profileViews} profile views</p>}
      <form onSubmit={open}><label>Open a VentureX player card or QR<input value={target} onChange={e=>setTarget(e.target.value)} placeholder="username or VX26001" required/></label><button disabled={opening}>{opening?'Opening…':'Open player card'}</button></form>
    <p><Link to="/venturex/scan">Scan a badge QR</Link></p>
    {connections===null&&!error&&<p role="status">Loading connections…</p>}
    {connections?.some(person=>person.status==='received')&&<section className="panel"><h2>Friend requests</h2>{connections.filter(person=>person.status==='received').map(person=><article className="staff-row" key={person.id}><span>{person.name}</span><button disabled={acting===person.id} onClick={()=>respond(person,'accept')}>Accept</button><button className="secondary" disabled={acting===person.id} onClick={()=>respond(person,'decline')}>Decline</button></article>)}</section>}
    {connections?.length===0&&<p>No connections yet. Scan another player’s badge or enter their handle above.</p>}
    {connections?.some(person=>person.status!=='received')&&<ul>{connections.filter(person=>person.status!=='received').map(person=><li key={person.id}><Link to={`/venturex/p/${person.username}`}>{person.name}</Link> · {person.status}</li>)}</ul>}
  </main>;
}

export function VenturexPublicProfile(){
  const {username}=useParams();
  const [profile,setProfile]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api(`/api/venturex/network/profiles/${encodeURIComponent(username)}`).then(body=>setProfile(body.profile)).catch(cause=>setError(cause.message));},[username]);
  if(error)return <main className="center"><p role="alert">{error}</p></main>;
  if(!profile)return <main className="center"><p role="status">Loading player card…</p></main>;
  return <main className="center"><article className="panel profile-card"><p className="eyebrow">VENTUREX PLAYER CARD · {profile.scanCount} VIEWS</p><h1>{profile.name}</h1><p>@{profile.username}</p><p>{profile.bio}</p><p>{profile.teamId||'Individual'}</p>
    <div className="links">{profile.linkedin&&<a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}{profile.portfolio&&<a href={profile.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}</div>
    <Link to="/venturex/network">Back to network</Link>
  </article></main>;
}

export function VenturexWifi(){
  const [wifi,setWifi]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/venturex/wifi').then(setWifi).catch(cause=>setError(cause.message));},[]);
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Event Wi-Fi</h1></div><Link to="/venturex">Back</Link></header>
    {error&&<p role="alert">{error}</p>}
    {!wifi&&!error&&<p role="status">Loading Wi-Fi details…</p>}
    {wifi&&<section className="panel"><p>{wifi.demo?'Demo only. Venue details will appear here.':'Choose this network in your Wi-Fi settings.'}</p><p>SSID {wifi.ssid}</p><p>Password {wifi.password}</p></section>}
  </main>;
}

export function VenturexChallenges(){
  const [data,setData]=useState(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  async function load(){try{setData(await api('/api/venturex/challenges'));}catch(cause){setMessage(cause.message);}}
  useEffect(()=>{load();},[]);
  const open=data?.timer?.started_at&&Date.parse(data.timer.ends_at)>Date.now()&&!data.timer.finalized_at;
  async function submit(event,taskId){
    event.preventDefault();setBusy(true);setMessage('');
    try{await api('/api/venturex/challenges/submit',{method:'POST',body:JSON.stringify({taskId,proof:new FormData(event.currentTarget).get('proof')})});setMessage('Proof sent.');await load();}
    catch(cause){setMessage(cause.message);}finally{setBusy(false);}
  }
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Challenges</h1></div><Link to="/venturex">Back</Link></header>
    {message&&<p role="status">{message}</p>}
    {!data&&!message&&<p role="status">Loading challenges…</p>}
    {data?.tasks?.length===0&&<p>No challenges have been published yet.</p>}
    {data&&!open&&<p className="notice">{data.timer?.finalized_at?'Results are finalized. Submissions are closed.':data.timer?.started_at?'The submission period has ended.':'Submissions open when the VentureX timer starts.'}</p>}
    {(data?.tasks||[]).map(task=><section className="panel" key={task.id}><h2>{task.title}</h2><p>{task.description}</p><p>{task.points} pts</p>
      {task.submission?<p>Status: {task.submission.status}</p>:<form onSubmit={event=>submit(event,task.id)}><label>Proof<textarea name="proof" required maxLength={2000}/></label><button disabled={busy||!open}>Send for review</button></form>}
    </section>)}
    {data?.leaderboard?.length>0&&<section className="panel"><h2>Leaderboard</h2><ol>{data.leaderboard.map(row=><li key={row.id}>{row.name} · {row.points} pts</li>)}</ol></section>}
  </main>;
}

export function VenturexSeating(){
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/venturex/event').then(setData).catch(cause=>setError(cause.message));},[]);
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Seating</h1></div><Link to="/venturex/event">Back</Link></header>
    {error&&<p role="alert">{error}</p>}
    {data?.assignment?<section className="panel"><p>Hall {data.assignment.hall||'TBA'}</p><p>Seat {data.assignment.seatNumber||'TBA'}</p><p>Team {data.assignment.teamId||'No team'}</p></section>:!error&&<p role="status">{data?'No seat is assigned yet.':'Loading seating…'}</p>}
  </main>;
}

export function VenturexEvent(){
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/venturex/event').then(setData).catch(cause=>setError(cause.message));},[]);
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Event checkpoint</h1></div><Link to="/venturex">Back</Link></header>
    {error&&<p role="alert">{error}</p>}
    {!data&&!error&&<p role="status">Loading event details…</p>}
    {data?.assignment&&<section className="panel"><h2>Seat assignment</h2><p>{data.assignment.participantId} · {data.assignment.teamId||'No team'} · {data.assignment.hall||'Hall TBA'} · {data.assignment.seatNumber||'Seat TBA'}</p></section>}
    <section className="panel"><h2>Schedule</h2>{data?.schedule?.length?data.schedule.map((item,index)=><article key={index}><h3>{item.label||item.date}</h3><ul>{(item.events||[]).map((event,i)=><li key={i}>{event.time} {event.title}</li>)}</ul></article>):data?<p>VentureX schedule will be published here.</p>:!error?<p role="status">Loading schedule…</p>:null}</section>
  </main>;
}

export function VolunteerQrCard(){
  const {code}=useParams();
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api(`/api/volunteer/qr/${encodeURIComponent(code)}`).then(setResult).catch(cause=>setError(cause.message));},[code]);
  return <main className="center"><section className="panel profile-card">
    <p className="eyebrow">VOLUNTEER CARD</p><h1>{code}</h1>
    {error?<p role="alert">{error}</p>:result?.status==='unassigned'?<p>This volunteer card has not been assigned.</p>:result?.status==='assigned'?<><h2>{result.staff.name}</h2><p>{result.staff.role}</p><p>This card identifies a staff member. It is not a login credential.</p>{result.events?.length>0&&<p>Event access: {result.events.map(event=>event.name).join(', ')}</p>}</>:<p role="status">Checking card…</p>}
  </section></main>;
}
