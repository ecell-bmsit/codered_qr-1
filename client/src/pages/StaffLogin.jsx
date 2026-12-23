import {useState} from 'react';
import {Navigate,useNavigate,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

function safeStaffReturn(requested,venturex){
  if(!requested||!requested.startsWith('/')||requested.startsWith('//')||requested.includes('\\')||requested.includes('://'))return null;
  if(venturex)return requested==='/venturex'||requested.startsWith('/venturex/')||requested.startsWith('/volunteer/qr/')?requested:null;
  if(requested.startsWith('/venturex')||requested.startsWith('/login')||requested.startsWith('/staff-login'))return null;
  return requested;
}

export function StaffLogin(){
  const {user,loading,setUser}=useAuth();
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const role=params.get('role')==='admin'?'admin':'volunteer';
  const eventKey=params.get('event')==='venturex'?'venturex26':'codered26';
  const [email,setEmail]=useState(role==='volunteer'&&eventKey==='codered26'?'volunteercr26@bmsit.in':'');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);

  if(user){
    if(user.eventKey&&user.eventKey!==eventKey)return <main className="login-world"><section className="panel login-card"><h1>Switch event</h1><p>You are signed in to another event.</p><button type="button" onClick={async()=>{await api('/api/auth/logout',{method:'POST'});setUser(null);}}>Log out and switch</button></section></main>;
    const requested=params.get('returnTo');
    const venturexHome=user.role==='volunteer'?'/venturex/volunteer':'/venturex/admin';
    const safe=safeStaffReturn(requested,user.eventKey==='venturex26')||(user.eventKey==='venturex26'?venturexHome:'/');
    return <Navigate to={safe} replace/>;
  }

  function chooseRole(next){
    if(next===role)return;
    const nextParams=new URLSearchParams(params);
    nextParams.set('role',next);
    setParams(nextParams,{replace:true});
    setEmail(next==='volunteer'&&eventKey==='codered26'?'volunteercr26@bmsit.in':'');
    setError('');
  }

  async function submit(e){
    e.preventDefault();
    if(loading||busy)return;
    setBusy(true);
    setError('');
    try{
      const result=await api('/api/auth/staff/login',{method:'POST',body:JSON.stringify({email,password,role,eventKey})});
      setUser(result.user);
      const requested=params.get('returnTo');
      navigate(safeStaffReturn(requested,eventKey==='venturex26')||(eventKey==='venturex26'?(role==='volunteer'?'/venturex/volunteer':'/venturex/admin'):'/'));
    }catch(cause){
      setError(cause.message);
    }finally{
      setBusy(false);
    }
  }

  return <main className="login-world">
    <section className="panel login-card">
      <p className="eyebrow">STAFF ACCESS</p>
      <h1>{role==='admin'?'Admin':'Volunteer'} login</h1>
      <div className="staff-role-switch" role="group" aria-label="Event"><button type="button" aria-pressed={eventKey==='codered26'} onClick={()=>{setParams(current=>{const next=new URLSearchParams(current);next.set('event','codered');return next;});setEmail(role==='volunteer'?'volunteercr26@bmsit.in':'');setPassword('');setError('');}}>CodeRed 26</button><button type="button" aria-pressed={eventKey==='venturex26'} onClick={()=>{setParams(current=>{const next=new URLSearchParams(current);next.set('event','venturex');return next;});setEmail('');setPassword('');setError('');}}>VentureX 26</button></div>
      <div className="staff-role-switch" role="group" aria-label="Staff login type">
        <button type="button" aria-pressed={role==='volunteer'} onClick={()=>chooseRole('volunteer')}>Volunteer</button>
        <button type="button" aria-pressed={role==='admin'} onClick={()=>chooseRole('admin')}>Admin</button>
      </div>
      <form onSubmit={submit} aria-busy={loading||busy}>
        <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label>
        <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>
        {error&&<p className="error" role="alert">{error}</p>}
        <button disabled={loading||busy}>{busy?'SIGNING IN…':`SIGN IN AS ${role==='admin'?'ADMIN':'VOLUNTEER'}`}</button>
      </form>
    </section>
  </main>;
}
