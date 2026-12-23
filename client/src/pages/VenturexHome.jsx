import {useEffect,useState} from 'react';
import {Link,Navigate,useNavigate} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

export function VenturexHome(){
  const {user,logout}=useAuth();
  const [profile,setProfile]=useState(null);
  const [announcements,setAnnouncements]=useState([]);
  const [requests,setRequests]=useState([]);
  const [form,setForm]=useState({name:'',bio:'',linkedin_url:'',portfolio_url:''});
  const [help,setHelp]=useState('');
  const [message,setMessage]=useState('');
  useEffect(()=>{
    api('/api/venturex/me').then(({participant})=>{setProfile(participant);setForm({name:participant.name||'',bio:participant.bio||'',linkedin_url:participant.linkedin_url||'',portfolio_url:participant.portfolio_url||''});}).catch(error=>setMessage(error.message));
    api('/api/venturex/announcements').then(body=>setAnnouncements(body.announcements)).catch(()=>{});
    api('/api/venturex/help').then(body=>setRequests(body.helpRequests)).catch(()=>{});
  },[]);
  if(profile&&profile.onboarding_completed!==true)return <Navigate to="/venturex/profile" replace/>;
  async function save(event){
    event.preventDefault();setMessage('');
    try{const result=await api('/api/venturex/me',{method:'PATCH',body:JSON.stringify(form)});setProfile(result.participant);setMessage('Profile saved.');}catch(error){setMessage(error.message);}
  }
  async function ask(event){
    event.preventDefault();setMessage('');
    try{const result=await api('/api/venturex/help',{method:'POST',body:JSON.stringify({description:help})});setRequests(current=>[result.helpRequest,...current]);setHelp('');setMessage('Help request sent.');}catch(error){setMessage(error.message);}
  }
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Welcome, {profile?.name||user.name}</h1></div><button className="secondary" onClick={logout}>Log out</button></header>
    <nav className="login-actions" aria-label="VentureX tools">
      <Link to="/venturex/pass">My pass</Link>
      <Link to="/venturex/scan">Scan QR</Link>
      <Link to="/venturex/network">Network</Link>
      <Link to="/venturex/games">Games</Link>
      <Link to="/venturex/event">Event info</Link>
      <Link to="/venturex/challenges">Challenges</Link>
      <Link to="/venturex/wifi">Wi-Fi</Link>
      <Link to="/venturex/map">Campus map</Link>
      <Link to="/venturex/seating">Seating</Link>
      <Link to="/venturex/profile">Profile</Link>
    </nav>
    {message&&<p role="status" className="notice">{message}</p>}
    <section className="panel"><h2>My event card</h2><p>{profile?.participant_id||user.participantId} - {profile?.team_id||'No team assigned'}</p>
      <form onSubmit={save}><label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required minLength={2}/></label>
        <label>Bio<input value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})}/></label>
        <label>LinkedIn URL<input type="url" value={form.linkedin_url} onChange={e=>setForm({...form,linkedin_url:e.target.value})}/></label>
        <label>Portfolio URL<input type="url" value={form.portfolio_url} onChange={e=>setForm({...form,portfolio_url:e.target.value})}/></label>
        <button>Save card</button>
      </form>
    </section>
    <section className="panel"><h2>Announcements</h2>{announcements.length?announcements.map(item=><article key={item.id}><h3>{item.title}</h3><p>{item.message}</p></article>):<p>No announcements yet.</p>}</section>
    <section className="panel"><h2>Ask for help</h2><form onSubmit={ask}><label>What do you need?<textarea value={help} onChange={e=>setHelp(e.target.value)} minLength={10} required/></label><button>Send request</button></form>
      {requests.length>0&&<ul>{requests.map(item=><li key={item.id}>{item.description} - {item.status}</li>)}</ul>}
    </section>
  </main>;
}

export function VenturexProfile(){
  const {logout,refresh}=useAuth();
  const navigate=useNavigate();
  const [form,setForm]=useState({name:'',bio:'',linkedin_url:'',portfolio_url:''});
  const [message,setMessage]=useState('');
  useEffect(()=>{api('/api/venturex/me').then(({participant})=>setForm({name:participant.name||'',bio:participant.bio||'',linkedin_url:participant.linkedin_url||'',portfolio_url:participant.portfolio_url||''})).catch(error=>setMessage(error.message));},[]);
  async function save(event){
    event.preventDefault();setMessage('');
    try{await api('/api/venturex/me',{method:'PATCH',body:JSON.stringify(form)});await refresh();navigate('/venturex',{replace:true});}catch(error){setMessage(error.message);}
  }
  return <main className="shell narrow"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Your VentureX card</h1></div><button className="secondary" onClick={logout}>Log out</button></header>
    {message&&<p role="status" className="notice">{message}</p>}
    <form className="panel" onSubmit={save}>
      <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required minLength={2}/></label>
      <label>Bio<input value={form.bio} onChange={e=>setForm({...form,bio:e.target.value})}/></label>
      <label>LinkedIn URL<input type="url" value={form.linkedin_url} onChange={e=>setForm({...form,linkedin_url:e.target.value})}/></label>
      <label>Portfolio URL<input type="url" value={form.portfolio_url} onChange={e=>setForm({...form,portfolio_url:e.target.value})}/></label>
      <button>Save and continue</button>
    </form>
    <Link to="/venturex">Back to VentureX</Link>
  </main>;
}
