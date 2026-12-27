import {useEffect,useState} from 'react';
import {Link,Navigate,useParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

export function QrBadge(){
  const {number}=useParams();
  const {user,loading}=useAuth();
  const [result,setResult]=useState(null);
  const [profile,setProfile]=useState(null);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  useEffect(()=>{
    if(loading)return;
    let active=true;setResult(null);setProfile(null);setError('');setMessage('');
    api(`/api/qr/${encodeURIComponent(number)}`).then(async value=>{
      if(!active)return;
      setResult(value);
      if(value.status==='assigned'&&user?.role!=='volunteer'){
        const details=await api(`/api/qr/${encodeURIComponent(number)}/profile`);
        if(active)setProfile(details);
      }
    }).catch(cause=>{if(active)setError(cause.message);});
    return()=>{active=false;};
  },[number,user,loading]);
  async function connect(){
    setMessage('Sending request…');
    try{
      const connected=await api(`/api/qr/${encodeURIComponent(number)}/connect`,{method:'POST',body:JSON.stringify({requestId:crypto.randomUUID()})});
      setProfile(current=>({...current,friendStatus:connected.mutual?'friends':'sent'}));
      setMessage(connected.message);
    }catch(cause){setMessage(cause.message);}
  }
  if(result?.status==='assigned'&&user?.role==='volunteer')return <Navigate to={`/volunteer/badge/${number}`} replace/>;
  const returnTo=encodeURIComponent(`/qr/${number}`);
  const p=profile?.participant;
  return <main className="center"><section className="panel profile-card">
    <p className="eyebrow">CODERED QR BADGE</p><h1>Badge {number}</h1>
    {error?<p role="alert">{error}</p>:result?.status==='unassigned'?<>
      <p>This QR is not linked to anyone yet.</p>
      {!user?<><p>To make it yours, log in and scan it while creating your player card.</p><Link className="login-link" to="/login?event=codered">Participant login</Link></>
        :user.role==='participant'&&user.eventKey!=='venturex26'&&<Link className="login-link" to="/profile">Scan it on my player card</Link>}
    </>:result?.status==='login_required'?<>
      <p>Log in to view this participant badge.</p>
      <Link className="login-link" to="/login">Participant login</Link>
      <Link to={`/staff-login?role=volunteer&event=codered&returnTo=${returnTo}`}>Volunteer login</Link>
    </>:result?.status==='volunteer_assigned'?<>
      <h2>{result.volunteer.name}</h2>
      <p>Volunteer · {result.volunteer.volunteerId}</p>
      <Link to="/volunteer/inventory">Resource desk</Link>
    </>:result?.status==='staff_only'?<>
      <p>This badge is assigned to a CodeRed volunteer.</p>
      {!user&&<Link to={`/staff-login?role=volunteer&event=codered&returnTo=${returnTo}`}>Staff login</Link>}
    </>:p?<>
      <div className="avatar" aria-hidden="true">{p.name.slice(0,1).toUpperCase()}</div>
      <h2>{p.name}</h2>
      <p className="handle">@{p.username||p.participantId}</p>
      {p.bio&&<p>{p.bio}</p>}
      <div className="links">{p.github&&<a href={p.github} target="_blank" rel="noreferrer">GitHub ↗</a>}{p.linkedin&&<a href={p.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>}{p.portfolio&&<a href={p.portfolio} target="_blank" rel="noreferrer">Portfolio ↗</a>}</div>
      {profile.isSelf?<p className="success">This is your badge.</p>:user?.role==='participant'?(profile.friendStatus==='friends'?<p className="success">You and {p.name} are friends.</p>:profile.friendStatus==='sent'?<p className="muted">Friend request sent. Waiting for {p.name} to accept.</p>:<button onClick={connect}>{profile.friendStatus==='received'?`ACCEPT ${p.name.toUpperCase()}'S REQUEST`:'SEND FRIEND REQUEST'}</button>):null}
      {message&&<p role="status" className="muted">{message}</p>}
    </>:<p role="status">Reading badge…</p>}
  </section></main>;
}

