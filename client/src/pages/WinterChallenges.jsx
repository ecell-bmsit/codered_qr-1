import {useAuth} from '../auth';
import {villageName} from '../villages';
import {useEffect,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {ProgramTabs} from '../Program';
import '../winter.css';

export function WinterChallenges(){
  const {user}=useAuth();
  const village=villageName(user.villageTheme);
  const [params]=useSearchParams();
  const house=params.get('house');
  const [data,setData]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[tab,setTab]=useState(null);
  async function load(){try{setData(await api('/api/winter'));}catch(e){setMessage(e.message);}}
  useEffect(()=>{load();},[]);
  async function submit(e,id){e.preventDefault();setBusy(true);try{await api('/api/winter/submit',{method:'POST',body:JSON.stringify({taskId:id,proof:new FormData(e.currentTarget).get('proof')})});setMessage('Proof sent. Points appear after volunteer approval.');await load();}catch(e){setMessage(e.message);}finally{setBusy(false);}}
  const open=data?.event.started_at&&Date.parse(data.event.ends_at)>Date.now()&&!data.event.finalized_at;
  const tasks=data?.tasks||[];
  const task=house?tasks.find(t=>String(t.house)===house):tasks.find(t=>t.id===tab)||tasks[0];
  return <main className="winter-challenges program-fit">
    <header>
      <div><h1>{house?'House '+house:'Winter challenges'}</h1><p>Each challenge earns individual points after volunteer approval.</p></div>
      <nav className="winter-links"><Link to="/game" replace={!!house}>{village}</Link><Link to="/leaderboard">Standings</Link></nav>
    </header>
    {message&&<p role="status">{message}</p>}
    {!data&&!message&&<p role="status">Loading challenges…</p>}
    {data&&!open&&<p className="notice">Submissions open when the 24-hour timer starts and close when it ends.</p>}
    {data&&!task&&<p role="status">This challenge is unavailable. <Link to="/game">Return to the village</Link></p>}
    {task&&<>
      {!house&&<ProgramTabs label="Challenges" value={task.id} onChange={setTab}
        tabs={tasks.map(t=>({id:t.id,label:`Task ${t.house}`}))}/>}
      <section className="program-panel winter-task" id={`panel-${task.id}`} role={house?undefined:"tabpanel"} aria-labelledby={house?"task-title":`tab-${task.id}`}>
        <div className="winter-task-head"><h2 id="task-title">{task.title}</h2><strong className="badge">{task.points} pts</strong></div>
        <p>{task.description}</p>
        {task.submission?<p className="winter-task-status">Status: <strong>{task.submission.status}</strong>{task.submission.review_note&&<span> / {task.submission.review_note}</span>}</p>
          :<form key={task.id} onSubmit={e=>submit(e,task.id)}>
            <label className="winter-proof-field">Your proof<textarea name="proof" required maxLength="2000" placeholder="Share the requested public link, participant ID, or detailed note."/></label>
            <button disabled={busy||!open}>Send for volunteer approval</button>
          </form>}
      </section>
    </>}
  </main>;
}
