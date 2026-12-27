import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {WifiSettings} from './Wifi';
import {FindVolunteer} from './VolunteerRoster';
import {InventoryBoard} from '../InventoryBoard';
import {foodResourceName,groupResources,remaining} from '../resourceGroups';
import '@fontsource-variable/inter/wght.css';

const POLL_MS=20000;
const CATEGORIES=[
  ['food','Food'],
  ['coffee','Coffee'],
  ['accommodation','Sleeping bag'],
  ['chill_room','Chill room'],
  ['other','Other']
];
const MEALS=['Breakfast','Lunch','Dinner','Snack'];

function settled(result,fallback){
  return result.status==='fulfilled'?result.value:fallback;
}

function when(value){
  if(!value)return '';
  return new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}

function clock(seconds){
  const safe=Math.max(0,seconds||0);
  return [Math.floor(safe/3600),Math.floor(safe%3600/60),safe%60].map(n=>String(n).padStart(2,'0')).join(':');
}

function isLow(resource){
  const left=remaining(resource);
  const total=resource.total_quantity||0;
  if(left===0)return true;
  if(total>0&&left/total<=0.15)return true;
  return total>5&&left<=5;
}

function titleCase(value){
  return value?value.charAt(0).toUpperCase()+value.slice(1):'';
}

function eventStatus(winter,now,offset){
  const event=winter?.event;
  if(!winter)return {label:'Connecting',remaining:null,hot:false};
  const started=!!event?.started_at;
  const final=!!event?.finalized_at;
  const left=event?.ends_at?Math.max(0,Math.ceil((Date.parse(event.ends_at)-now-offset)/1000)):86400;
  if(final)return {label:'Results locked',remaining:0,hot:false};
  if(started&&left===0)return {label:'Time is up',remaining:0,hot:true};
  if(started)return {label:clock(left),remaining:left,hot:false};
  return {label:'Not started',remaining:null,hot:false};
}

export function AdminHome({user,logout}){
  const [desk,setDesk]=useState({
    status:'loading',
    stats:null,
    resources:[],
    roster:[],
    qrBadges:[],
    repos:null,
    staff:[],
    proofs:[],
    help:[],
    winter:null,
    errors:{}
  });
  const [query,setQuery]=useState('');
  const [participants,setParticipants]=useState([]);
  const [message,setMessage]=useState('');
  const [category,setCategory]=useState('food');
  const [day,setDay]=useState('1');
  const [meal,setMeal]=useState('Breakfast');
  const [customName,setCustomName]=useState('');
  const [creating,setCreating]=useState(false);
  const [updatedAt,setUpdatedAt]=useState(null);
  const [now,setNow]=useState(Date.now());
  const [offset,setOffset]=useState(0);

  async function load(){
    const [stats,resources,roster,repos,staff,proofs,help,winter,qrBadges]=await Promise.allSettled([
      api('/api/admin/stats'),
      api('/api/admin/resources'),
      api('/api/admin/roster'),
      api('/api/admin/repositories'),
      api('/api/admin/staff'),
      api('/api/winter/review'),
      api('/api/operations/help'),
      api('/api/winter'),
      api('/api/qr')
    ]);
    const errors={};
    if(stats.status==='rejected')errors.stats=stats.reason.message;
    if(resources.status==='rejected')errors.resources=resources.reason.message;
    if(roster.status==='rejected')errors.roster=roster.reason.message;
    if(repos.status==='rejected')errors.repos=repos.reason.message;
    if(staff.status==='rejected')errors.staff=staff.reason.message;
    if(proofs.status==='rejected')errors.proofs=proofs.reason.message;
    if(help.status==='rejected')errors.help=help.reason.message;
    if(winter.status==='rejected')errors.winter=winter.reason.message;
    if(qrBadges.status==='rejected')errors.qrBadges=qrBadges.reason.message;
    const winterData=settled(winter,null);
    if(winterData?.serverNow)setOffset(Date.parse(winterData.serverNow)-Date.now());
    setDesk({
      status:Object.keys(errors).length===9?'error':'ready',
      stats:settled(stats,null),
      resources:settled(resources,{resources:[]}).resources||settled(stats,{resources:[]}).resources||[],
      roster:settled(roster,{roster:[]}).roster||[],
      qrBadges:settled(qrBadges,{badges:[]}).badges||[],
      repos:settled(repos,null),
      staff:settled(staff,{staff:[]}).staff||[],
      proofs:settled(proofs,{submissions:[]}).submissions||[],
      help:(settled(help,{helpRequests:[]}).helpRequests||[]).filter(item=>item.status==='pending'),
      winter:winterData,
      errors
    });
    setUpdatedAt(new Date());
  }

  useEffect(()=>{
    let active=true;
    const tick=()=>{if(active)load().catch(()=>{});};
    tick();
    const timer=setInterval(tick,POLL_MS);
    const clockTick=setInterval(()=>setNow(Date.now()),1000);
    return()=>{active=false;clearInterval(timer);clearInterval(clockTick);};
  },[]);

  useEffect(()=>{
    const timer=setTimeout(()=>{
      if(query.trim())api(`/api/admin/participants?q=${encodeURIComponent(query)}`).then(r=>setParticipants(r.participants)).catch(e=>setMessage(e.message));
      else setParticipants([]);
    },250);
    return()=>clearTimeout(timer);
  },[query]);

  const loading=desk.status==='loading';
  const stats=desk.stats;
  const sections=useMemo(()=>groupResources(desk.resources),[desk.resources]);
  const stockLeft=desk.resources.reduce((sum,item)=>sum+remaining(item),0);
  const lowItems=desk.resources.filter(isLow);
  const setupPending=desk.roster.filter(item=>!item.onboarding_completed).length;
  const setupComplete=desk.roster.filter(item=>item.onboarding_completed).length;
  const teams=new Set(desk.roster.map(item=>item.team_id).filter(Boolean)).size;
  const qrAssigned=desk.qrBadges.filter(item=>item.tag_id||item.roster_volunteer_id).length;
  const admins=desk.staff.filter(item=>item.role==='admin').length;
  const volunteers=desk.staff.filter(item=>item.role==='volunteer').length;
  const event=eventStatus(desk.winter,now,offset);
  const winterPending=desk.winter?.pending??0;

  async function createResource(e){
    e.preventDefault();
    const form=e.currentTarget;
    const totalQuantity=Number(new FormData(form).get('totalQuantity'));
    const name=category==='food'&&!customName.trim()?foodResourceName(day,meal):customName.trim();
    setCreating(true);
    try{
      const result=await api('/api/admin/resources',{method:'POST',body:JSON.stringify({name,category,totalQuantity})});
      setMessage(result.message);
      form.reset();
      setCategory('food');
      setDay('1');
      setMeal('Breakfast');
      setCustomName('');
      await load();
    }catch(error){setMessage(error.message);}
    finally{setCreating(false);}
  }

  function show(value,errorKey){
    if(loading||desk.errors[errorKey])return '—';
    return value;
  }

  return <main className="shell volunteer-shell volunteer-dash admin-dash">
    <header className="volunteer-dash-head">
      <div>
        <h1>Admin desk</h1>
        <p>{user.name}</p>
      </div>
      <div className="header-actions">
        <Link to="/operations">Radio and help</Link>
        <button className="secondary compact" type="button" onClick={logout}>Log out</button>
      </div>
    </header>

    {desk.status==='error'&&<p className="error" role="alert">The desk could not load. <button type="button" className="secondary compact" onClick={()=>load()}>Try again</button></p>}
    {message&&<p className="notice" role="status">{message}</p>}

    <section className="volunteer-status admin-status" aria-label="Event status">
      <Link to="/admin/participants">
        <strong>{show(stats?.totalParticipants??desk.roster.length,'stats')}</strong>
        <span>Participants</span>
      </Link>
      <Link to="/admin/tags">
        <strong>{show(`${qrAssigned} / ${desk.qrBadges.length}`,'qrBadges')}</strong>
        <span>QR badges assigned</span>
      </Link>
      <a href="#stock">
        <strong>{show(stockLeft,'resources')}</strong>
        <span>Stock left</span>
      </a>
      <a href="#proofs" className={(stats?.pendingProofs??desk.proofs.length)?'is-hot':''}>
        <strong>{show(stats?.pendingProofs??desk.proofs.length,'stats')}</strong>
        <span>Proofs waiting</span>
      </a>
      <a href="#help" className={desk.help.length?'is-hot':''}>
        <strong>{show(desk.help.length,'help')}</strong>
        <span>Help open</span>
      </a>
      <Link to="/admin/participants" className={setupPending?'is-hot':''}>
        <strong>{show(setupPending,'roster')}</strong>
        <span>Setup pending</span>
      </Link>
      <a href="#repositories" className={desk.repos?.stats?.conflicts?'is-hot':''}>
        <strong>{show(desk.repos?.stats?.conflicts??0,'repos')}</strong>
        <span>Repo conflicts</span>
      </a>
      <Link to="/timer/control" className={event.hot?'is-hot':''}>
        <strong>{show(event.label,'winter')}</strong>
        <span>Event clock</span>
      </Link>
    </section>

    <section className="panel admin-facts" aria-labelledby="facts-heading">
      <div className="volunteer-section-head">
        <h2 id="facts-heading">Event numbers</h2>
        <Link to="/admin/participants">Roster</Link>
      </div>
      <dl>
        <div><dt>Teams</dt><dd>{show(teams,'roster')}</dd></div>
        <div><dt>Setup complete</dt><dd>{show(setupComplete,'roster')}</dd></div>
        <div><dt>Resource types</dt><dd>{show(stats?.totalResources??desk.resources.length,'stats')}</dd></div>
        <div><dt>Stock capacity</dt><dd>{show(stats?.totalCapacity??desk.resources.reduce((sum,item)=>sum+(item.total_quantity||0),0),'stats')}</dd></div>
        <div><dt>Resources issued</dt><dd>{show(stats?.totalDistributed??0,'stats')}</dd></div>
        <div><dt>Transactions</dt><dd>{show(stats?.totalTransactions??0,'stats')}</dd></div>
        <div><dt>Repos submitted</dt><dd>{show(desk.repos?.stats?.submitted??0,'repos')}</dd></div>
        <div><dt>Repos pending</dt><dd>{show(desk.repos?.stats?.pending??0,'repos')}</dd></div>
        <div><dt>Winter proofs</dt><dd>{show(winterPending,'winter')}</dd></div>
        <div><dt>Staff</dt><dd>{show(`${admins} admin · ${volunteers} volunteer`,'staff')}</dd></div>
      </dl>
    </section>

    <nav className="admin-section-nav" aria-label="Desk sections">
      <a href="#create">Create resource</a>
      <a href="#find">Find participant</a>
      <a href="#wifi">Wi-Fi settings</a>
      <a href="#proofs">Proofs waiting</a>
      <a href="#help">Help open</a>
      <a href="#repositories">Repositories</a>
      <a href="#find-volunteer">Find volunteer</a>
      <a href="#stock">Inventory</a>
    </nav>

    <div className="admin-sections">
      <section className="panel admin-section" id="create" aria-labelledby="create-heading">
        <h2 id="create-heading">Create resource</h2>
        <p>New items appear in the matching volunteer section. Food uses day and meal so Day 1 breakfast stays separate from Day 2 lunch.</p>
        <form onSubmit={createResource}>
          <label>Category
            <select name="category" value={category} onChange={e=>setCategory(e.target.value)} required>
              {CATEGORIES.map(([value,label])=><option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {category==='food'&&<>
            <label>Day
              <select value={day} onChange={e=>setDay(e.target.value)}>
                <option value="1">Day 1</option>
                <option value="2">Day 2</option>
                <option value="3">Day 3</option>
              </select>
            </label>
            <label>Meal
              <select value={meal} onChange={e=>setMeal(e.target.value)}>
                {MEALS.map(item=><option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </>}
          <label>{category==='food'?'Custom name (optional)':'Name'}
            <input name="name" maxLength="100" value={customName} onChange={e=>setCustomName(e.target.value)} required={category!=='food'} placeholder={category==='food'?foodResourceName(day,meal):category==='accommodation'?'Sleeping bag':category==='coffee'?'Coffee':''}/>
          </label>
          <label>Total quantity<input name="totalQuantity" type="number" min="0" max="100000" required/></label>
          <button disabled={creating}>{creating?'Creating…':'Create resource'}</button>
        </form>
      </section>

      <div className="admin-section-stack">
        <section className="panel admin-section" id="find" aria-labelledby="find-heading">
          <h2 id="find-heading">Find participant</h2>
          <p>Search by name, email, team, or ID, then open the participant record.</p>
          <label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name, email, team, or ID"/></label>
          {query.trim()&&participants.length===0&&<p className="inv-status">No matching participants.</p>}
          {participants.length>0&&<div className="search-results">{participants.map(p=><Link className="participant-row" to={`/admin/participants/${p.id}`} key={p.id}><strong>{p.name}</strong><span>{p.participantId} · {p.teamId||'No team'}</span><small>{p.email}</small></Link>)}</div>}
          <p className="admin-inline-link"><Link to="/admin/participants">Open full roster</Link></p>
        </section>

        <WifiSettings/>
      </div>

      <section className="panel admin-section" id="proofs" aria-labelledby="proofs-heading">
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

      <section className="panel admin-section" id="help" aria-labelledby="help-heading">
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

      <section className="panel admin-section" id="repositories" aria-labelledby="repo-heading">
        <div className="volunteer-section-head">
          <h2 id="repo-heading">Repositories</h2>
          <Link to="/admin/repositories">Audit</Link>
        </div>
        {desk.errors.repos&&<p className="error" role="alert">{desk.errors.repos}</p>}
        {loading?<p className="inv-status" aria-busy="true">Loading repositories…</p>
          :!desk.repos?<p className="inv-status">Repository counts are unavailable.</p>
          :<ul className="admin-repo-stats">
            <li><span>Teams</span><b>{desk.repos.stats.total}</b></li>
            <li><span>Submitted</span><b>{desk.repos.stats.submitted}</b></li>
            <li><span>Pending</span><b>{desk.repos.stats.pending}</b></li>
            <li className={desk.repos.stats.conflicts?'is-hot':''}><span>Conflicts</span><b>{desk.repos.stats.conflicts}</b></li>
          </ul>}
      </section>

      <FindVolunteer/>

      <section className="panel admin-section admin-inventory" id="stock" aria-labelledby="stock-heading">
        <div className="volunteer-section-head">
          <h2 id="stock-heading">Inventory</h2>
          <Link to="/volunteer/inventory">Desk</Link>
        </div>
        {desk.errors.resources&&<p className="error" role="alert">{desk.errors.resources}</p>}
        {loading?<p className="inv-status" aria-busy="true">Loading inventory…</p>
          :!sections.length?<p className="empty inv-status">No inventory items yet. Create food, coffee, sleeping bags, and other resources above.</p>
          :<InventoryBoard
            resources={desk.resources}
            headingLevel={3}
            idPrefix="admin-inv"
            renderItem={(resource,_section,ItemTag)=><article className={`inv-tile${isLow(resource)?' is-low':remaining(resource)<resource.total_quantity?' is-used':''}`} key={resource.id}>
              <ItemTag>{resource.name}</ItemTag>
              <p className="inv-meta">{remaining(resource)} of {resource.total_quantity} left</p>
              {isLow(resource)&&<p className="inv-flag">Low stock</p>}
              <form onSubmit={async event=>{event.preventDefault();const totalQuantity=Number(new FormData(event.currentTarget).get('totalQuantity'));try{await api('/api/admin/resources/'+resource.id,{method:'PATCH',body:JSON.stringify({totalQuantity})});await load();}catch(error){setMessage(error.message);}}}>
                <label>Total quantity<input name="totalQuantity" type="number" min={resource.distributed_quantity||0} max="100000" defaultValue={resource.total_quantity} required/></label>
                <button type="submit">Update stock</button>
              </form>
            </article>}
          />}
        {lowItems.length>0&&<div className="volunteer-low">
          <h3>Low stock</h3>
          <ul>
            {lowItems.slice(0,8).map(item=><li key={item.id}><span>{item.name}</span><b>{remaining(item)} of {item.total_quantity}</b></li>)}
          </ul>
        </div>}
      </section>
    </div>

    <nav className="volunteer-jobs-nav" aria-label="Admin jobs">
      <Link to="/admin/participants">Roster</Link>
      <Link to="/timer/control#review">Challenge review</Link>
      <Link to="/admin/tags">QR badge assignment</Link>
      <Link to="/admin/staff">Staff accounts</Link>
      <Link to="/staff/resources">Resource tracking</Link>
      <Link to="/admin/repositories">Repositories</Link>
      <Link to="/timer/control">Winter timer</Link>
      <Link to="/volunteer/inventory">Inventory desk</Link>
      <Link to="/operations">Radio and help</Link>
    </nav>
    {updatedAt&&<p className="volunteer-updated">Updated {when(updatedAt.toISOString())}</p>}
  </main>;
}
