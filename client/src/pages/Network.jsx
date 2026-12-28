import {useEffect,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import QRCode from 'react-qr-code';
import {api} from '../api';
import {useAuth} from '../auth';
import {rememberHome} from '../homeCache';
import {coderedBadgePath} from '../printedQr';
import {Icon} from '../arcade';
import {ProgramPanel,ProgramTabs} from '../Program';
import './network.css';

function initial(name){
  return (name||'?').trim().charAt(0).toUpperCase()||'?';
}

function statusLabel(person){
  if(person.status==='friends')return 'Friends';
  if(person.status==='sent')return 'Request sent';
  return person.status;
}

function PersonLine({person,detail,status}){
  return <>
    <div className="mini-avatar" aria-hidden="true">{initial(person.name)}</div>
    <div className="network-person">
      <strong>{person.name}</strong>
      <span>{detail}</span>
    </div>
    {status&&<em className={`network-status is-${person.status}`}>{status}</em>}
  </>;
}

const PROFILE_LINKS=[['github','GitHub'],['linkedin','LinkedIn'],['portfolio','Portfolio']];

function PersonLinks({person}){
  const links=PROFILE_LINKS.filter(([key])=>person[key]);
  if(!links.length)return null;
  return <div className="network-links">
    {links.map(([key,label])=><a key={key} href={person[key]} target="_blank" rel="noreferrer" aria-label={`${person.name} on ${label}`}>{label} ↗</a>)}
  </div>;
}

function MyQr(){
  const [badge,setBadge]=useState(undefined);
  const [error,setError]=useState('');
  function load(){
    setError('');
    api('/api/qr/mine').then(result=>setBadge(result.badge)).catch(err=>setError(err.message));
  }
  useEffect(load,[]);
  if(error)return <p className="error" role="alert">Could not load your QR. {error} <button type="button" className="secondary" onClick={load}>Try again</button></p>;
  if(badge===undefined)return <p className="tv-wait-line" role="status">Loading your QR…</p>;
  if(!badge)return <div className="program-empty">
    <strong>No QR is linked to you yet</strong>
    <p>Scan one from your team’s packet to link it. <Link to="/profile">Scan my QR</Link></p>
  </div>;
  return <div className="network-qr">
    <div className="network-qr-code" role="img" aria-label={`Your QR, ${badge.badgeNumber}`}><QRCode value={`${window.location.origin}${badge.path}`} size={208}/></div>
    <strong>{badge.badgeNumber}</strong>
    <p>Ask another player to scan this to connect with you.</p>
  </div>;
}

const VIEWS=['connect','qr','connections'];

export function Network(){
  const [params,setParams]=useSearchParams();
  const view=VIEWS.includes(params.get('view'))?params.get('view'):'connect';
  const {user}=useAuth();
  const navigate=useNavigate();
  const [stats,setStats]=useState(null);
  const [connections,setConnections]=useState(null);
  const [target,setTarget]=useState('');
  const [error,setError]=useState('');
  const [loadError,setLoadError]=useState('');
  const [busy,setBusy]=useState(false);
  const [acting,setActing]=useState('');

  async function load(){
    setLoadError('');
    try{
      const [nextStats,nextConnections]=await Promise.all([
        api('/api/network/stats'),
        api('/api/network/connections')
      ]);
      setStats(nextStats);
      rememberHome(user?.userId,{stats:nextStats});
      setConnections(nextConnections.connections||[]);
    }catch(err){
      setLoadError(err.message);
    }
  }

  useEffect(()=>{load();},[user?.userId]);

  async function connectProfile(username){
    await api(`/api/network/profiles/${encodeURIComponent(username)}/scan`,{method:'POST'});
    navigate(`/p/${encodeURIComponent(username)}`);
  }

  async function open(event){
    event.preventDefault();
    setError('');
    const raw=target.trim();
    if(!raw)return;
    setBusy(true);
    try{
      const printed=coderedBadgePath(raw);
      if(printed)return navigate(printed);
      if(/^https?:\/\//i.test(raw)&&new URL(raw).origin!==window.location.origin)throw new Error('Use a CodeRed badge URL or player handle.');
      try{
        const url=new URL(raw,window.location.origin);
        const profile=url.pathname.match(/^\/p\/([^/]+)/);
        if(profile)return await connectProfile(profile[1]);
      }catch{}
      await connectProfile(raw.replace(/^@/,''));
    }catch(err){
      setError(err.message);
    }finally{
      setBusy(false);
    }
  }

  async function respond(person,action){
    setError('');
    setActing(person.id);
    try{
      await api(`/api/network/requests/${person.id}/${action}`,{method:'POST'});
      setConnections(list=>action==='accept'
        ?list.map(item=>item.id===person.id?{...item,status:'friends',mutual:true}:item)
        :list.filter(item=>item.id!==person.id));
    }catch(err){
      setError(err.message);
    }finally{
      setActing('');
    }
  }

  const requests=(connections||[]).filter(person=>person.status==='received');
  const people=(connections||[]).filter(person=>person.status!=='received');
  const loading=connections===null&&!loadError;

  return <main className="shell narrow network-page">
    <header>
      <div><h1>Your network</h1></div>
      <Link className="network-scan" to="/scan"><Icon name="scan"/> Scan QR badge</Link>
    </header>
    {loading&&<p className="tv-wait-line" role="status">Loading your network…</p>}
    {loadError&&<p className="error" role="alert">{loadError} <button type="button" className="secondary" onClick={load}>Try again</button></p>}
    <ProgramTabs label="Network sections" value={view} onChange={next=>setParams(next==='connect'?{}:{view:next},{replace:true})}
      tabs={[{id:'connect',label:'Connect'},{id:'qr',label:'My QR'},{id:'connections',label:requests.length?`Connections · ${requests.length} new`:'Connections'}]}/>
    {view==='qr'&&<ProgramPanel id="qr"><MyQr/></ProgramPanel>}
    {view==='connect'&&!loading&&<ProgramPanel id="connect">
      <section className="stats" aria-label="Network activity">
        <div><strong>{stats?.connectionsMade??'—'}</strong><span>Connections made</span></div>
        <div><strong>{stats?.profileViews??'—'}</strong><span>Profile views</span></div>
      </section>
      <section className="network-entry">
        <h2>Open a player badge</h2>
        <p>Scan their QR badge, or enter a profile handle or badge URL here.</p>
        <form onSubmit={open}>
          <label>Handle or badge URL
            <input value={target} onChange={event=>setTarget(event.target.value)} placeholder="@firstname_middlename_lastname" required autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off"/>
          </label>
          <button disabled={busy}>{busy?'Opening…':'OPEN & CONNECT'}</button>
        </form>
        {error&&<p className="error" role="alert">{error}</p>}
      </section>
    </ProgramPanel>}
    {view==='connections'&&connections&&<ProgramPanel id="connections">
      {error&&<p className="error" role="alert">{error}</p>}
      {requests.length>0&&<section className="network-block">
        <h2>Friend requests</h2>
        <div className="connection-grid">
          {requests.map(person=><div className="network-item" key={person.id}><div className="connection is-request">
            <PersonLine person={person} detail={`Scanned your QR badge · ${person.teamId||'Individual'}`}/>
            <div className="network-reply">
              <button type="button" disabled={acting===person.id} onClick={()=>respond(person,'accept')}>ACCEPT</button>
              <button type="button" className="secondary" disabled={acting===person.id} onClick={()=>respond(person,'decline')}>DECLINE</button>
            </div>
          </div><PersonLinks person={person}/></div>)}
        </div>
      </section>}
      <section className="network-block">
        <h2>People you met</h2>
        {people.length?<div className="connection-grid">
          {people.map(person=>{
            const detail=person.teamId||'Individual';
            const status=statusLabel(person);
            const line=<PersonLine person={person} detail={detail} status={status}/>;
            return <div className="network-item" key={person.id}>
              {person.username?<Link className="connection" to={`/p/${person.username}`}>{line}</Link>:<div className="connection">{line}</div>}
              <PersonLinks person={person}/>
            </div>;
          })}
        </div>:<div className="program-empty">
          <strong>No one here yet</strong>
          <p>Scan another participant’s QR badge, or show them your QR.</p>
        </div>}
      </section>
    </ProgramPanel>}
  </main>;
}
