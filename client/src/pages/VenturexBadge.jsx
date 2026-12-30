import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

export function VenturexBadge(){
  const {code}=useParams();
  const {user}=useAuth();
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let current=true;
    setResult(null);setError('');setMessage('');
    api(`/api/venturex/qr/${encodeURIComponent(code)}`).then(value=>{if(current)setResult(value);}).catch(cause=>{if(current)setError(cause.message);});
    return()=>{current=false;};
  },[code,user]);
  async function connect(){
    setBusy(true);setMessage('Sending request…');
    try{
      const connected=await api('/api/venturex/network/connect',{method:'POST',body:JSON.stringify({badgeId:code})});
      setResult(current=>({...current,friendStatus:connected.mutual?'friends':'sent'}));
      setMessage(connected.message);
    }catch(cause){setMessage(cause.message);}finally{setBusy(false);}
  }
  const p=result?.participant;
  return <main className="center"><section className="panel profile-card">
    <p className="eyebrow">VENTUREX 26</p><h1>Badge {code}</h1>
    {error?<p role="alert">{error}</p>:result?.status==='unassigned'?<>
      <p>This QR is not linked to anyone yet.</p>
      {!user?<><p>To make it yours, log in and scan it while creating your player card.</p><Link to="/login?event=venturex">VentureX login</Link></>
        :user.role==='participant'&&user.eventKey==='venturex26'&&<Link to="/venturex/profile">Scan it on my player card</Link>}
    </>:result?.status==='login_required'?<><p>Sign in to view this participant badge.</p><Link to="/login?event=venturex">VentureX login</Link></>:result?.status==='assigned'&&p?<>
      <h2>{p.name}</h2>
      {p.username&&<p>@{p.username}</p>}
      {p.bio&&<p>{p.bio}</p>}
      <p>{p.teamId||'No team'}</p>
      <p>QR ID {result.badgeId}</p>
      <div className="links">{p.linkedin&&<a href={p.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}{p.portfolio&&<a href={p.portfolio} target="_blank" rel="noreferrer">Portfolio</a>}</div>
      {result.isSelf?<p className="success">This is your badge.</p>:user?.role==='participant'?(result.friendStatus==='friends'?<p className="success">You and {p.name} are friends.</p>:result.friendStatus==='sent'?<p className="muted">Friend request sent. Waiting for {p.name} to accept.</p>:<button disabled={busy} onClick={connect}>{busy?'Sending…':result.friendStatus==='received'?`ACCEPT ${p.name.toUpperCase()}'S REQUEST`:'SEND FRIEND REQUEST'}</button>):null}
      {message&&<p role="status">{message}</p>}
    </>:<p role="status">Checking badge…</p>}
  </section></main>;
}
