import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';

export function Repository(){
  const [link,setLink]=useState('');
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState('Loading submission status…');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{api('/api/participants/repository').then(r=>{setLink(r.githubLink||'');setOpen(r.submissionsOpen);setMessage(r.submissionsOpen?'Submissions are open. Only public repositories are accepted.':'Submissions are currently locked. Your existing link remains visible.');}).catch(e=>setMessage(e.message));},[]);
  async function save(e){e.preventDefault();setBusy(true);setMessage('Verifying repository with GitHub…');try{const result=await api('/api/participants/repository',{method:'PUT',body:JSON.stringify({githubLink:link})});setLink(result.githubLink);setMessage(result.message);}catch(error){setMessage(error.message);}finally{setBusy(false);}}
  return <main className="shell narrow program-fit">
    <header><div><h1>GitHub repository</h1></div><Link to="/">Back to hub</Link></header>
    <section className="program-panel repository-panel">
      <p role="status">{message}</p>
      {link&&!open&&<a className="repository-link" href={link} target="_blank" rel="noreferrer">{link} ↗</a>}
      <form onSubmit={save}>
        <label>Public GitHub repository URL<input type="url" value={link} onChange={e=>setLink(e.target.value)} placeholder="https://github.com/owner/repository" required disabled={!open||busy}/></label>
        <button disabled={!open||busy}>{busy?'VERIFYING…':open?'VERIFY & SAVE':'SUBMISSIONS LOCKED'}</button>
      </form>
    </section>
  </main>;
}
