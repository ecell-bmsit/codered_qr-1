import {useEffect,useState} from 'react';
import {Link,Navigate,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {ProgramTabs} from '../Program';
import {
  groupByHouse,
  resolveSelectedHouse,
  resolveSelectedTask,
} from '../winterProgress';
import '../winter.css';

export function WinterChallenges(){
  const [params]=useSearchParams();
  const houseParam=params.get('house');
  const [data,setData]=useState(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [selectedHouse,setSelectedHouse]=useState(1);

  async function load(){
    try{
      setData(await api('/api/winter'));
    }catch(e){
      setMessage(e.message);
    }
  }

  useEffect(()=>{load();},[]);

  async function submit(e,id){
    e.preventDefault();
    setBusy(true);
    try{
      const proof=new FormData(e.currentTarget).get('proof');
      const res=await api('/api/winter/submit',{method:'POST',body:JSON.stringify({taskId:id,proof})});
      setMessage(res?.message||'Proof sent. Points appear after volunteer approval.');
      await load();
    }catch(e){
      setMessage(e.message);
    }finally{
      setBusy(false);
    }
  }

  const open=data?.event.started_at&&Date.parse(data.event.ends_at)>Date.now()&&!data.event.finalized_at;
  const tasks=data?.tasks||[];
  const houses=groupByHouse(tasks);
  const totalSubmitted=tasks.filter(t=>Boolean(t.submission)).length;
  const currentHouse=resolveSelectedHouse(houses,houseParam,selectedHouse);
  const task=resolveSelectedTask(currentHouse,null);

  function chooseHouse(id){
    setSelectedHouse(Number(id));
  }

  const heading=houseParam
    ?(currentHouse?`House ${currentHouse.house} · ${currentHouse.name}`:`House ${houseParam}`)
    :'Winter challenges';
  const subtitle=houseParam&&currentHouse
    ?`${currentHouse.submitted} of ${currentHouse.total} submitted · Completing one unlocks the next.`
    :`${totalSubmitted} of ${tasks.length||20} submitted across 3 houses.`;

  if(houseParam==='4')return <Navigate to="/games" replace/>;

  return <main className="winter-challenges program-fit">
    <header>
      <div>
        <h1>{heading}</h1>
        <p>{subtitle}</p>
      </div>
      <nav className="winter-links">
        {houseParam&&<Link to="/winter-challenges">All houses</Link>}
        <Link to="/games">Games</Link>
        <Link to="/game">Village</Link>
        <Link to="/leaderboard">Standings</Link>
      </nav>
    </header>
    {message&&<p role="status">{message}</p>}
    {!data&&!message&&<p className="tv-wait-line" role="status">Loading challenges…</p>}
    {data&&!open&&<p className="notice">Submissions open when the 24-hour timer starts and close when it ends.</p>}
    {data&&!currentHouse&&<p role="status">This house is unavailable. <Link to="/game">Return to the village</Link></p>}
    {currentHouse&&<>
      {!houseParam&&<ProgramTabs label="Houses" value={String(currentHouse.house)} onChange={chooseHouse}
        tabs={houses.map(h=>({id:String(h.house),label:`House ${h.house} · ${h.submitted}/${h.total}`}))}/>}
      {currentHouse.complete&&<p className="notice">All {currentHouse.total} challenges in House {currentHouse.house} are submitted.</p>}
      {task&&<section className="program-panel winter-task" id={`panel-${task.id}`} aria-labelledby="task-title">
        <div className="winter-task-head">
          <h2 id="task-title">{task.locked?`Task ${task.order} locked`:`Task ${task.order}: ${task.title}`}</h2>
          <strong className="badge">{task.points} pts</strong>
        </div>
        {task.locked?<div className="winter-locked">
          <p>Complete Task {task.prerequisiteOrder} in House {currentHouse.house} to unlock this challenge.</p>
        </div>:<>
          <p>{task.description}</p>
          {task.submission?<div className="winter-task-done">
            <p className="winter-task-status">
              Status: <strong>{task.submission.status}</strong>
              {task.submission.status==='approved'&&<span> (+{task.submission.points} pts)</span>}
              {task.submission.review_note&&<span> / {task.submission.review_note}</span>}
            </p>
          </div>:<form key={task.id} onSubmit={e=>submit(e,task.id)}>
            <label className="winter-proof-field">Your proof
              <textarea name="proof" required maxLength="2000" placeholder="Paste your Google Drive / YouTube link and any requested participant IDs or notes."/>
            </label>
            <button disabled={busy||!open}>Send for volunteer approval</button>
          </form>}
        </>}
      </section>}
    </>}
  </main>;
}
