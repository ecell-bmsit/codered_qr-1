import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';

export function Repository(){
  const [link,setLink]=useState('');
  const [info,setInfo]=useState(null);
  const [message,setMessage]=useState('Loading submission status…');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{api('/api/participants/repository').then(r=>{
    setInfo(r);setLink(r.githubLink||'');
    setMessage(!r.submissionsOpen?'Submissions are currently locked by the organizers.':r.isLeader?'Submissions are open. Only public repositories are accepted.':`Only your team leader${r.leaderName?` (${r.leaderName})`:''} can submit the repository.`);
  }).catch(e=>setMessage(e.message));},[]);
  const canEdit=Boolean(info?.submissionsOpen&&info?.isLeader);
  async function save(e){e.preventDefault();setBusy(true);setMessage('Verifying repository with GitHub…');try{const result=await api('/api/participants/repository',{method:'PUT',body:JSON.stringify({githubLink:link})});setLink(result.githubLink);setMessage(result.message);}catch(error){setMessage(error.message);}finally{setBusy(false);}}
  return <main className="shell narrow program-fit">
    <header><div><h1>GitHub repository</h1></div><Link to="/">Back to hub</Link></header>
    <section className="program-panel repository-panel">
      <p role="status">{message}</p>
      {info?.teamName&&<p className="repo-team"><span>Team</span><strong>{info.teamName}</strong></p>}
      {info&&!canEdit&&<div className="repo-readonly">
        <span className="repo-label">Submitted repository</span>
        {link?<a className="repository-link" href={link} target="_blank" rel="noreferrer">{link} ↗</a>:<p className="repo-empty">No repository submitted yet.</p>}
        <span className="repo-state">{!info.submissionsOpen?'Submissions locked':'Leader only'}</span>
      </div>}
      {canEdit&&<form onSubmit={save}>
        <label>Public GitHub repository URL<input type="url" value={link} onChange={e=>setLink(e.target.value)} placeholder="https://github.com/owner/repository" required disabled={busy}/></label>
        <button disabled={busy}>{busy?'VERIFYING…':'VERIFY & SAVE'}</button>
      </form>}
    </section>
  </main>;
}
