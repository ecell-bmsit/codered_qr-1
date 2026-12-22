import {villageName} from '../villages';
import {useEffect,useState} from 'react';
import {ProgramTabs} from '../Program';
import {Link,Navigate} from 'react-router-dom';
import QRCode from 'react-qr-code';
import {api} from '../api';
import {EVENT_TOOLS,Icon,Readout} from '../arcade';
import {useAuth} from '../auth';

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

function EventPass({tagState}){
  const [notice,setNotice]=useState('');
  const [view,setView]=useState('qr');
  const tag=tagState.value?.tag;
  const badgePath=tag?.url?.match(/\/nfc\/t\/[a-zA-Z0-9_-]{32}\/?$/)?.[0];
  async function copy(){
    try{await navigator.clipboard.writeText(tag.url);setNotice('Badge link copied.');}
    catch{setNotice('Copy the badge link from the field below.');}
  }
  const status=tagState.status==='loading'?'Checking':tag?'Tag assigned':tagState.status==='error'?'Check failed':'Awaiting tag';
  return <section className="arc-pass" aria-labelledby="pass-title">
    <div className="arc-pass-head"><h2 id="pass-title">Event pass</h2><span className={`arc-chip${tag?' is-on':''}`}>{status}</span></div>
    {tag&&<ProgramTabs label="Pass views" value={view} onChange={setView}
      tabs={[{id:'qr',label:'QR code'},{id:'link',label:'Badge link'}]}/>}
    {view==='qr'||!tag?<>
      <div className="arc-qr">{tag?<div role="img" aria-label="Backup QR code for your NFC badge"><QRCode value={tag.url} size={148}/></div>:<div className="arc-qr-empty" aria-hidden="true"><span>CR</span></div>}</div>
      <p className="arc-note">Tap your NFC badge at the volunteer desk. If a phone cannot read it, show this QR code.</p>
      {tagState.status==='loading'&&<p className="arc-note" role="status">Checking your badge assignment…</p>}
      {tagState.status==='error'&&<div className="arc-note arc-note-warn" role="alert"><p>Could not load your badge. {tagState.error}</p><button type="button" className="arc-retry" onClick={tagState.retry}>Try again</button></div>}
      {tagState.status==='ready'&&!tag&&<p className="arc-note arc-note-warn">No NFC tag has been assigned yet. Ask the badge desk; your participant ID still works.</p>}
    </>:<>
      <label className="arc-field">Backup badge link<input readOnly value={tag.url} onFocus={event=>event.currentTarget.select()}/></label>
      <div className="arc-pass-actions">
        {badgePath?<Link className="arc-btn" to={badgePath}>Open my badge</Link>:<a className="arc-btn" href={tag.url}>Open my badge</a>}
        <button type="button" className="arc-btn arc-btn-ghost" onClick={copy}>Copy link</button>
      </div>
      {notice&&<p className="arc-note" role="status">{notice}</p>}
    </>}
  </section>;
}

export function ParticipantDashboard({user}){
  if(!user.onboardingCompleted)return <Navigate to="/profile" replace/>;
  return <ReadyParticipantDashboard user={user}/>;
}

export function PassScreen(){
  const tagState=useCheckpoint('/api/nfc/my-tag');
  return <main className="tv-pass"><EventPass tagState={tagState}/></main>;
}

const menuSections=[
  {title:'Event essentials',tools:[...EVENT_TOOLS,{to:'/wifi',label:'Wi-Fi ID & password',icon:'wifi'},{to:'/pass',label:'My event pass',icon:'pass'}]},
  {title:'Player tools',tools:[
    {to:'/games',label:'Gaming Corner',icon:'gamepad'},
    {to:'/scan',label:'Scan player QR',icon:'scan'},
    {to:'/winter-challenges',label:'Winter challenges',icon:'flag'},
    {to:'/timer',label:'Event timer',icon:'timer'},
    {to:'/leaderboard',label:'Winter leaderboard',icon:'trophy'}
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

function ReadyParticipantDashboard({user}){
  const eventState=useCheckpoint('/api/participants/event');
  const networkState=useCheckpoint('/api/network/stats');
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
        {seatFailed&&<p className="arc-note arc-note-warn" role="alert">Seating details could not load. <button type="button" className="arc-retry" onClick={eventState.retry}>Try again</button></p>}
        <nav aria-label="Player actions">
          <Link className="village" to="/game"><Icon name="village"/> {villageName(user.villageTheme)} challenges</Link>
          <Link to="/games"><Icon name="gamepad"/> Gaming Corner</Link>
          <Link className="networking" to="/network"><Icon name="people"/> Meet other players</Link>
        </nav>
        {networkState.status==='ready'&&<p>{count(stats?.connectionsMade)} connections · {count(stats?.profileViews)} profile views</p>}
        {networkState.status==='loading'&&<p className="arc-note arc-meet-note" role="status">Loading network activity…</p>}
        {networkState.status==='error'&&<p className="arc-note arc-meet-note" role="alert">Network counts are unavailable. <button type="button" className="arc-retry" onClick={networkState.retry}>Try again</button></p>}
    </main>;
}
