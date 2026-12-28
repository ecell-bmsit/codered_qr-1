import {villageName} from '../villages';
import {useEffect,useRef,useState} from 'react';
import {ProgramTabs} from '../Program';
import {Link,Navigate,useNavigate} from 'react-router-dom';
import QRCode from 'react-qr-code';

import {api} from '../api';
import {EVENT_TOOLS,Icon,Readout} from '../arcade';
import {useAuth} from '../auth';
import {loadHomeEvent,loadHomeStats,readHomeCache} from '../homeCache';

function useCheckpoint(path){
  const [state,setState]=useState({status:'loading',value:null,error:''});
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    setState({status:'loading',value:null,error:''});
    api(path).then(value=>active&&setState({status:'ready',value,error:''})).catch(error=>active&&setState({status:'error',value:null,error:error.message}));
    return()=>{active=false;};
  },[path,attempt]);
  return {...state,retry:()=>setAttempt(value=>value+1)};
}

function EventPass({tagState,cardState}){
  const {user}=useAuth();
  const badge=tagState.value?.badge;
  const status=tagState.status==='loading'?'Checking':badge?'Badge assigned':tagState.status==='error'?'Check failed':'Awaiting badge';
  const card=cardState.value?.participant;
  const missing=card?[!card.github_profile&&'GitHub',!card.linkedin_url&&'LinkedIn'].filter(Boolean).join(' & '):'';
  return <section className="arc-pass" aria-labelledby="pass-title">
    <div className="arc-pass-head"><h2 id="pass-title">Event pass</h2><span className={`arc-chip${badge?' is-on':''}`}>{status}</span></div>
      <p className="arc-pass-handle">@{user?.username||user?.participantId||'player'}</p>
      {badge&&<p className="arc-pass-help">QR ID {badge.badgeNumber}. Show this number at meals and help desks.</p>}
      {badge&&<div className="arc-pass-qr" style={{background:'#fff',padding:12,width:'fit-content',margin:'12px auto'}} aria-label={`My QR badge ${badge.badgeNumber}`}><QRCode value={`${window.location.origin}${badge.path}`} size={160}/></div>}
      {!badge&&<p className="arc-pass-help">Scan a participant QR to open their profile.</p>}
      <Link className="arc-pass-scan" to="/scan"><Icon name="scan"/> Scan QR badge</Link>
      {badge&&<Link className="arc-pass-scan" to={badge.path}>Open my badge</Link>}
      <Link className="arc-pass-scan" to="/profile"><Icon name="edit"/> {missing?`Add ${missing}`:'Edit my profile'}</Link>
      {tagState.status==='loading'&&<p className="arc-note" role="status">Checking your badge assignment…</p>}
      {tagState.status==='error'&&<div className="arc-note arc-note-warn" role="alert"><p>Could not load your badge. {tagState.error}</p><button type="button" className="arc-retry" onClick={tagState.retry}>Try again</button></div>}
      {tagState.status==='ready'&&!badge&&<p className="arc-note arc-note-warn">No QR is linked to your profile yet. <Link to="/profile">Scan my QR</Link></p>}
  </section>;
}

export function ParticipantDashboard({user}){
  if(!user.onboardingCompleted)return <Navigate to="/profile" replace/>;
  return <ReadyParticipantDashboard user={user}/>;
}

export function PassScreen(){
  const tagState=useCheckpoint('/api/qr/mine');
  const cardState=useCheckpoint('/api/participants/me');
  return <main className="tv-pass"><EventPass tagState={tagState} cardState={cardState}/></main>;
}

const menuSections=[
  {title:'Event essentials',tools:[...EVENT_TOOLS,{to:'/wifi',label:'Wi-Fi ID & password',icon:'wifi'},{to:'/pass',label:'My event pass',icon:'pass'}]},
  {title:'Player tools',tools:[
    {to:'/games',label:'Gaming Corner',icon:'gamepad'},
    {to:'/scan',label:'Scan player QR',icon:'scan'},
    {to:'/winter-challenges',label:'Winter challenges',icon:'flag'},
    {to:'/leaderboard',label:'Winter leaderboard',icon:'trophy'},
    {to:'/portal-guide',label:'Know about the portal',icon:'info'}
  ]}
];

let lastMenuSection=menuSections[0].title;

export function PlayerMenu(){
  const {logout}=useAuth();
  const [section,setSection]=useState(lastMenuSection);
  function choose(title){lastMenuSection=title;setSection(title);}
  return <main className="channel tv-options program-fit">
    <header>
      <h1>Event menu</h1>
      <button className="menu-logout" onClick={logout}><Icon name="exit"/> Log out</button>
    </header>
    <ProgramTabs label="Menu sections" value={section} onChange={choose}
      tabs={menuSections.map(({title})=>({id:title,label:title}))}/>
    <nav aria-label="Event tools">{menuSections.map(({title,tools})=>
      <section key={title} hidden={title!==section} id={`panel-${title}`} role="tabpanel" aria-labelledby={`tab-${title}`}>
        {tools.map(({to,label,icon})=>
          <Link key={to} to={to}><Icon name={icon}/>{label}</Link>)}
      </section>)}</nav>
  </main>;
}

function useHomeSlice(userId,kind){
  const cached=readHomeCache(userId);
  const cachedValue=kind==='event'?cached?.event:cached?.stats;
  const [state,setState]=useState(()=>cachedValue?{status:'ready',value:cachedValue,error:''}:{status:'loading',value:null,error:''});
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;
    const current=readHomeCache(userId);
    const value=kind==='event'?current?.event:current?.stats;
    if(value&&attempt===0){
      setState({status:'ready',value,error:''});
      return()=>{active=false;};
    }
    if(!value)setState({status:'loading',value:null,error:''});
    const load=kind==='event'?loadHomeEvent:loadHomeStats;
    load(userId,attempt>0).then(next=>active&&setState({status:'ready',value:next,error:''})).catch(error=>active&&setState({status:'error',value:null,error:error.message}));
    return()=>{active=false;};
  },[userId,kind,attempt]);
  return {...state,retry:()=>setAttempt(value=>value+1)};
}

function HomeActions({villageTheme}){
  const navigate=useNavigate();
  const links=useRef([]);
  const actions=[
    {to:'/game',className:'village',icon:'village',label:`${villageName(villageTheme)} challenges`},
    {to:'/games',icon:'gamepad',label:'Gaming Corner'},
    {to:'/network',className:'networking',icon:'people',label:'Meet other players'}
  ];
  const [selected,setSelected]=useState(0);
  function move(step){
    setSelected(current=>{
      const next=(current+step+actions.length)%actions.length;
      queueMicrotask(()=>links.current[next]?.focus());
      return next;
    });
  }
  useEffect(()=>{
    function onKey(event){
      if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.target.closest?.('input,textarea,select'))return;
      if(event.key==='ArrowDown'){event.preventDefault();move(1);}
      else if(event.key==='ArrowUp'){event.preventDefault();move(-1);}
      else if((event.key==='Enter'||event.key===' ')&&!event.target.closest?.('a,button')){
        event.preventDefault();
        navigate(actions[selected].to);
      }
    }
    window.addEventListener('keydown',onKey);
    return()=>window.removeEventListener('keydown',onKey);
  },[navigate,selected,villageTheme]);
  return <nav aria-label="Player actions">
    {actions.map((action,index)=>
      <Link key={action.to} ref={node=>{links.current[index]=node;}} className={[action.className,index===selected?'is-selected':''].filter(Boolean).join(' ')}
        to={action.to} aria-current={index===selected?'true':undefined} onFocus={()=>setSelected(index)}>
        <Icon name={action.icon}/> {action.label}
      </Link>)}
  </nav>;
}

function ReadyParticipantDashboard({user}){
  const eventState=useHomeSlice(user.userId,'event');
  const networkState=useHomeSlice(user.userId,'stats');
  const badgeState=useCheckpoint('/api/qr/mine');
  const assignment=eventState.value?.assignment;
  const stats=networkState.value;
  const name=user.name?.trim()||'Player';
  const seatLoading=eventState.status==='loading';
  const seatFailed=eventState.status==='error';
  const place=(value,fallback)=>seatLoading?'…':value||fallback||(seatFailed?'—':'Not assigned');
  const count=value=>networkState.status==='ready'?value:'—';
  return <main className="channel tv-home arc-profile">
        <div className="arc-id">
          <div className="arc-id-text"><h1 title={name}>{name}</h1><p>{user.username?`@${user.username}`:'Player profile'} / ID {user.participantId}</p></div>
        </div>
        <dl className="player-stats">
          <Readout label="Team" busy={seatLoading}>{place(assignment?.teamId,user.teamId)}</Readout>
          <Readout label="Track" busy={seatLoading}>{place(assignment?.track,user.track)}</Readout>
          <Readout label="Hall" busy={seatLoading}>{place(assignment?.hall)}</Readout>
          <Readout label="Seat" busy={seatLoading}>{place(assignment?.seatNumber)}</Readout>
        </dl>
        {badgeState.status==='ready'&&!badgeState.value.badge&&<p className="arc-note arc-note-warn" role="status">You need a linked QR for meals. <Link to="/profile">Scan my QR</Link></p>}
        {seatFailed&&<p className="arc-note arc-note-warn" role="alert">Seating details could not load. <button type="button" className="arc-retry" onClick={eventState.retry}>Try again</button></p>}
        <HomeActions villageTheme={user.villageTheme}/>
        {networkState.status==='ready'&&<p>{count(stats?.connectionsMade)} connections · {count(stats?.profileViews)} profile views</p>}
        {networkState.status==='loading'&&<p className="arc-note arc-meet-note" role="status">Loading network activity…</p>}
        {networkState.status==='error'&&<p className="arc-note arc-meet-note" role="alert">Network counts are unavailable. <button type="button" className="arc-retry" onClick={networkState.retry}>Try again</button></p>}
    </main>;
}
