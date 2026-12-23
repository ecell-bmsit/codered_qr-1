import {VolunteerQrCamera} from './VolunteerQrCamera';
import {useEffect,useMemo,useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {api} from '../api';
import {groupResources,remaining} from '../resourceGroups';
import '@fontsource-variable/inter/wght.css';

const POLL_MS=20000;

function tokenFrom(value){
  const raw=String(value||'').trim();
  try{
    const url=new URL(raw);
    const match=url.pathname.match(/^\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/);
    if(match)return match[1];
  }catch{}
  return /^[A-Za-z0-9_-]{32}$/.test(raw)?raw:'';
}

function isLow(resource){
  const left=remaining(resource);
  const total=resource.total_quantity||0;
  if(left===0)return true;
  if(total>0&&left/total<=0.15)return true;
  return total>5&&left<=5;
}

function when(value){
  if(!value)return '';
  return new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}

function titleCase(value){
  return value?value.charAt(0).toUpperCase()+value.slice(1):'';
}

function settled(result,fallback){
  return result.status==='fulfilled'?result.value:fallback;
}

export function VolunteerHome({user,logout}){
  const navigate=useNavigate();
  const [badge,setBadge]=useState('');
  const [cameraOn,setCameraOn]=useState(false);
  const [pendingBadge,setPendingBadge]=useState(null);
  const [badgeBusy,setBadgeBusy]=useState(false);
  const [badgeError,setBadgeError]=useState('');
  const [desk,setDesk]=useState({status:'loading',resources:[],proofs:[],help:[],station:null,errors:{}});
  const [updatedAt,setUpdatedAt]=useState(null);

  async function load(){
    const [resources,proofs,help,station]=await Promise.allSettled([
      api('/api/operations/resources'),
      api('/api/winter/review'),
      api('/api/operations/help'),
      api('/api/badges/station')
    ]);
    const errors={};
    if(resources.status==='rejected')errors.resources=resources.reason.message;
    if(proofs.status==='rejected')errors.proofs=proofs.reason.message;
    if(help.status==='rejected')errors.help=help.reason.message;
    if(station.status==='rejected')errors.station=station.reason.message;
    setDesk({
      status:Object.keys(errors).length===4?'error':'ready',
      resources:settled(resources,{resources:[]}).resources||[],
      proofs:settled(proofs,{submissions:[]}).submissions||[],
      help:(settled(help,{helpRequests:[]}).helpRequests||[]).filter(item=>item.status==='pending'),
      station:settled(station,null),
      errors
    });
    setUpdatedAt(new Date());
  }

  useEffect(()=>{
    let active=true;
    const tick=()=>{if(active)load().catch(()=>{});};
    tick();
    const timer=setInterval(tick,POLL_MS);
    return()=>{active=false;clearInterval(timer);};
  },[]);

  const sections=useMemo(()=>groupResources(desk.resources),[desk.resources]);
  const stockLeft=desk.resources.reduce((sum,item)=>sum+remaining(item),0);
  const lowItems=desk.resources.filter(isLow);
  const written=desk.station?.totals?.written;
  const issued=desk.station?.totals?.issued;
  const loading=desk.status==='loading';

  async function inspectBadge(value){
    setCameraOn(false);setBadgeError('');setPendingBadge(null);setBadgeBusy(true);
    try{
      const raw=String(value||'').trim();
      const number=raw.match(/^(?:https?:\/\/[^/]+\/qr\/)?(\d{3})\/?$/)?.[1];
      let path;
      if(number&&Number(number)>=1&&Number(number)<=255){
        const result=await api(`/api/qr/${number}`);
        if(result.status!=='assigned')throw new Error('This QR badge is not assigned yet.');
        path=result.path;
      }else{
        const token=tokenFrom(raw);
        if(!token)throw new Error('Enter a CodeRed QR URL or badge number.');
        path=`/volunteer/nfc/${token}`;
      }
      const token=path?.match(/^\/volunteer\/nfc\/([A-Za-z0-9_-]{32})$/)?.[1];
      if(!token)throw new Error('Could not read this badge.');
      const details=await api(`/api/nfc/tags/${token}`);
      if(!details.participant)throw new Error('This badge has no participant.');
      setPendingBadge({path,number,participant:details.participant});
    }catch(e){setBadgeError(e.message);}finally{setBadgeBusy(false);}
  }
  function openBadge(event){event.preventDefault();inspectBadge(badge);}

  return <main className="shell volunteer-shell volunteer-dash">
    <header className="volunteer-dash-head">
      <div>
        <h1>Volunteer desk</h1>
        <p>{user.name}</p>
      </div>
      <div className="header-actions">
        <Link to="/operations">Radio and help</Link>
        <button className="secondary compact" type="button" onClick={logout}>Log out</button>
      </div>
    </header>

    {desk.status==='error'&&<p className="error" role="alert">The desk could not load. <button type="button" className="secondary compact" onClick={()=>load()}>Try again</button></p>}

    <section className="volunteer-status" aria-label="Desk status">
      <Link to="/timer/control#review" className={desk.proofs.length?'is-hot':''}>
        <strong>{loading||desk.errors.proofs?'—':desk.proofs.length}</strong>
        <span>Proofs waiting</span>
      </Link>
      <Link to="/operations" className={desk.help.length?'is-hot':''}>
        <strong>{loading||desk.errors.help?'—':desk.help.length}</strong>
        <span>Help open</span>
      </Link>
      <a href="#stock">
        <strong>{loading||desk.errors.resources?'—':stockLeft}</strong>
        <span>Stock left</span>
      </a>
      <Link to="/volunteer/badges">
        <strong>{loading||desk.errors.station?'—':`${written??0} / ${issued??0}`}</strong>
        <span>Badges written</span>
      </Link>
    </section>

    <section className="panel volunteer-badge" aria-labelledby="badge-desk-heading">
      <h2 id="badge-desk-heading">Open a participant badge</h2>
      <p>Scan a participant QR code. Check the details, then accept or reject the scan.</p>
      {!pendingBadge&&<button type="button" onClick={()=>setCameraOn(value=>!value)}>{cameraOn?'Stop camera':'Scan QR with camera'}</button>}
      {cameraOn&&<VolunteerQrCamera onScan={inspectBadge}/>}
      {pendingBadge&&<section className="panel" aria-label="Scanned participant">
        <h3>{pendingBadge.participant.name}</h3>
        <p>{pendingBadge.participant.participantId} - {pendingBadge.participant.teamId||'No team'}{pendingBadge.number?` - Badge ${pendingBadge.number}`:''}</p>
        <div className="resource-actions"><button type="button" onClick={()=>navigate(pendingBadge.path)}>ACCEPT</button><button type="button" className="secondary" onClick={()=>{setPendingBadge(null);setBadge('');setCameraOn(true);}}>REJECT / SCAN AGAIN</button></div>
      </section>}
      <form onSubmit={openBadge}>
        <label>QR URL, number, or legacy token
          <input value={badge} onChange={event=>setBadge(event.target.value)} required autoComplete="off" spellCheck="false"/>
        </label>
        {badgeError&&<p className="error" role="alert">{badgeError}</p>}
        <button disabled={badgeBusy}>{badgeBusy?'Checking-':'Check badge'}</button>
      </form>
    </section>

    <div className="volunteer-board">
      <div className="volunteer-queues">
        <section className="panel" aria-labelledby="proofs-heading">
          <div className="volunteer-section-head">
            <h2 id="proofs-heading">Proofs waiting</h2>
            <Link to="/timer/control#review">Review</Link>
          </div>
          {desk.errors.proofs&&<p className="error" role="alert">{desk.errors.proofs}</p>}
          {loading?<p className="inv-status" aria-busy="true">Loading proofs…</p>
            :!desk.proofs.length?<p className="inv-status">No proofs waiting.</p>
            :<ul className="volunteer-queue">
              {desk.proofs.slice(0,5).map(item=><li key={item.id}>
                <Link to="/timer/control#review">
                  <strong>{item.tasks?.title||'Challenge proof'}</strong>
                  <span>{item.participants?.name||'Participant'} {item.participants?.participant_id}</span>
                  <time dateTime={item.created_at}>{when(item.created_at)}</time>
                </Link>
              </li>)}
            </ul>}
        </section>

        <section className="panel" aria-labelledby="help-heading">
          <div className="volunteer-section-head">
            <h2 id="help-heading">Help open</h2>
            <Link to="/operations">Desk</Link>
          </div>
          {desk.errors.help&&<p className="error" role="alert">{desk.errors.help}</p>}
          {loading?<p className="inv-status" aria-busy="true">Loading help…</p>
            :!desk.help.length?<p className="inv-status">The help queue is empty.</p>
            :<ul className="volunteer-queue">
              {desk.help.slice(0,5).map(item=><li key={item.id}>
                <Link to="/operations">
                  <strong>{item.participants?.name||'Participant'}</strong>
                  <span>{titleCase(item.category)} · {titleCase(item.priority)}</span>
                  <time dateTime={item.created_at}>{when(item.created_at)}</time>
                </Link>
              </li>)}
            </ul>}
        </section>
      </div>

      <section className="panel" id="stock" aria-labelledby="stock-heading">
        <div className="volunteer-section-head">
          <h2 id="stock-heading">Stock</h2>
          <Link to="/staff/resources">Tracking</Link>
        </div>
        {desk.errors.resources&&<p className="error" role="alert">{desk.errors.resources}</p>}
        {loading?<p className="inv-status" aria-busy="true">Loading stock…</p>
          :!sections.length?<p className="empty inv-status">No inventory items yet. An admin can add food, coffee, sleeping bags, and other resources.</p>
          :<ul className="volunteer-stock">
            {sections.map(section=>{
              const left=section.items.reduce((sum,item)=>sum+remaining(item),0);
              const low=section.items.filter(isLow).length;
              const href=section.key==='food'?'/volunteer/inventory/food':`/volunteer/inventory/${section.key}`;
              return <li key={section.key}>
                <Link to={href}>
                  <strong>{section.title}</strong>
                  <span>{section.items.length} item{section.items.length===1?'':'s'}</span>
                  <b>{left} left</b>
                  {low>0&&<em>{low} low</em>}
                </Link>
              </li>;
            })}
          </ul>}
        {lowItems.length>0&&<div className="volunteer-low">
          <h3>Low stock</h3>
          <ul>
            {lowItems.slice(0,6).map(item=><li key={item.id}><span>{item.name}</span><b>{remaining(item)} of {item.total_quantity}</b></li>)}
          </ul>
        </div>}
      </section>
    </div>

    <nav className="volunteer-jobs-nav" aria-label="Volunteer jobs">
      <Link to="/volunteer/badges">Badge writing</Link>
      <Link to="/timer/control#review">Challenge review</Link>
      <Link to="/staff/resources">Resource tracking</Link>
      <Link to="/operations">Radio and help</Link>
    </nav>
    {updatedAt&&<p className="volunteer-updated">Updated {when(updatedAt.toISOString())}</p>}
  </main>;
}
