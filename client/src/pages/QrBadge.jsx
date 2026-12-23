import {useEffect,useState} from 'react';
import {Link,Navigate,useParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';

export function QrBadge(){
  const {number}=useParams();
  const {user,loading}=useAuth();
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    if(loading)return;
    let active=true;setResult(null);setError('');
    api(`/api/qr/${encodeURIComponent(number)}`).then(value=>{if(active)setResult(value);}).catch(cause=>{if(active)setError(cause.message);});
    return()=>{active=false;};
  },[number,user,loading]);
  if(result?.path)return <Navigate to={result.path} replace/>;
  const returnTo=encodeURIComponent(`/qr/${number}`);
  return <main className="center"><section className="panel profile-card">
    <p className="eyebrow">CODERED QR BADGE</p><h1>Badge {number}</h1>
    {error?<p role="alert">{error}</p>:result?.status==='unassigned'?<p>Not assigned yet. Please visit the registration desk.</p>:result?.status==='login_required'?<>
      <p>Log in to view this participant badge.</p>
      <Link className="login-link" to={`/login?returnTo=${returnTo}`}>Participant login</Link>
      <Link to={`/staff-login?role=volunteer&returnTo=${returnTo}`}>Volunteer login</Link>
    </>:<p role="status">Reading badge…</p>}
  </section></main>;
}
