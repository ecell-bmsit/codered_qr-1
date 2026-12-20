import {useState} from 'react';
import {Navigate,useNavigate,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

export function StaffLogin(){
  const {user,loading,setUser}=useAuth();
  const navigate=useNavigate();
  const [params,setParams]=useSearchParams();
  const role=params.get('role')==='admin'?'admin':'volunteer';
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);

  if(loading)return <main className="center"><div className="panel" role="status">Loading session…</div></main>;
  if(user)return <Navigate to="/" replace/>;

  function chooseRole(next){
    if(next===role)return;
    const nextParams=new URLSearchParams(params);
    nextParams.set('role',next);
    setParams(nextParams,{replace:true});
    setError('');
  }

  async function submit(e){
    e.preventDefault();
    setBusy(true);
    setError('');
    try{
      const result=await api('/api/auth/staff/login',{method:'POST',body:JSON.stringify({email,password,role})});
      setUser(result.user);
      const requested=params.get('returnTo');
      navigate(requested?.startsWith(`/${role}/`)?requested:'/');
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
      <div className="staff-role-switch" role="group" aria-label="Staff login type">
        <button type="button" aria-pressed={role==='volunteer'} onClick={()=>chooseRole('volunteer')}>Volunteer</button>
        <button type="button" aria-pressed={role==='admin'} onClick={()=>chooseRole('admin')}>Admin</button>
      </div>
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username"/></label>
        <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password"/></label>
        {error&&<p className="error" role="alert">{error}</p>}
        <button disabled={busy}>{busy?'SIGNING IN…':`SIGN IN AS ${role==='admin'?'ADMIN':'VOLUNTEER'}`}</button>
      </form>
    </section>
  </main>;
}
