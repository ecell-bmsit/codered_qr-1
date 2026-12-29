import {useEffect,useState} from 'react';
import {Link,Navigate,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {ProgramTabs} from '../Program';
import {
  earnedPoints,
  groupByHouse,
  resolveSelectedHouse,
  resolveSelectedTask,
  taskState,
  taskStateLabel,
} from '../winterProgress';
import '../winter.css';

const ICONS={
  approved:<path d="M2.5 8.5 6.3 12 13.5 4"/>,
  pending:<path d="M4 2h8M4 14h8M5 2c0 4 6 8 6 12M11 2c0 4-6 8-6 12"/>,
  rejected:<path d="m3.5 3.5 9 9m0-9-9 9"/>,
  locked:<path d="M3 7.5h10V14H3zM5 7.5V5a3 3 0 0 1 6 0v2.5"/>,
  open:<path d="M4 14.5V2l8.5 3.5L4 9"/>,
};

function StateIcon({state}){
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">{ICONS[state]||ICONS.pending}</svg>;
}

function HouseLabel({house}){
  return <>
    <span className="winter-tab-name">{house.name}</span>
    <span className="winter-tab-progress">
      <span className="winter-meter" aria-hidden="true">{house.tasks.map(t=><i key={t.id} className={t.submission?'is-sent':''}/>)}</span>
      {house.submitted}/{house.total}
    </span>
  </>;
}

function Result({task,closed}){
  const {status,points,review_note:note}=task.submission;
  const title=status==='approved'?`Approved: +${points} points`:status==='rejected'?'Not approved':'Waiting for a volunteer';
  const text=note||(status==='approved'?'These points count towards your standing.'
    :status==='rejected'?`This task earns no points.${closed?'':' You can carry on with the next one.'}`
    :'Your proof is sent. Points appear here once it is approved.');
  return <div className={`winter-result is-${status}`}>
    <StateIcon state={status}/>
    <strong>{title}</strong>
    <p>{status==='rejected'&&note?`Volunteer’s note: ${note}`:text}</p>
  </div>;
}

export function WinterChallenges(){
  const [params]=useSearchParams();
  const houseParam=params.get('house');
  const [data,setData]=useState(null);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [selectedHouse,setSelectedHouse]=useState(1);
  const [selectedTask,setSelectedTask]=useState(null);
  const [drafts,setDrafts]=useState({});
  const [now,setNow]=useState(Date.now());
  const [offset,setOffset]=useState(0);

  async function load(){
    try{
      const next=await api('/api/winter');
      setOffset(Date.parse(next.serverNow)-Date.now());
      setNow(Date.now());
      setData(next);
    }catch(e){
      setMessage(e.message);
    }
  }

  useEffect(()=>{load();const tick=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(tick);},[]);

  async function submit(e,id){
    e.preventDefault();
    setBusy(true);
    try{
      const res=await api('/api/winter/submit',{method:'POST',body:JSON.stringify({taskId:id,proof:drafts[id]})});
      setMessage(res?.message||'Proof sent. Points appear after volunteer approval.');
      setSelectedTask(null);
      await load();
    }catch(e){
      setMessage(e.message);
    }finally{
      setBusy(false);
    }
  }

  const serverTime=now+offset;
  const closed=Boolean(data)&&(serverTime>=Date.parse(data.submissionsCloseAt)||Boolean(data.event.finalized_at)
    ||Boolean(data.event.ends_at&&serverTime>=Date.parse(data.event.ends_at)));
  const open=Boolean(data?.event.started_at)&&!closed;
  const tasks=data?.tasks||[];
  const houses=groupByHouse(tasks);
  const totalSubmitted=tasks.filter(t=>Boolean(t.submission)).length;
  const currentHouse=resolveSelectedHouse(houses,houseParam,selectedHouse);
  const task=resolveSelectedTask(currentHouse,selectedTask);
  const next=currentHouse?.activeTask;

  function chooseHouse(id){
    setSelectedHouse(Number(id));
    setSelectedTask(null);
    setMessage('');
  }

  function chooseTask(id){
    setSelectedTask(id);
    setMessage('');
  }

  const heading=houseParam
    ?(currentHouse?`House ${currentHouse.house} · ${currentHouse.name}`:`House ${houseParam}`)
    :'Winter challenges';
  const subtitle=houseParam&&currentHouse
    ?`${currentHouse.submitted} of ${currentHouse.total} submitted.${closed?'':' Each one you send unlocks the next.'}`
    :`${totalSubmitted} of ${tasks.length||20} submitted across 3 houses.`;

  if(houseParam==='4')return <Navigate to="/games" replace/>;

  return <main className="winter-challenges program-fit">
    <header>
      <div>
        <h1>{heading}</h1>
        <p>{subtitle}</p>
      </div>
      {data&&<p className="winter-total"><strong>{earnedPoints(tasks)}</strong> points</p>}
    </header>
    {message&&<p role="status">{message}</p>}
    {!data&&!message&&<p className="tv-wait-line" role="status">Loading challenges…</p>}
    {closed&&<p className="notice"><strong>Submissions are closed.</strong> Proofs already sent will still be reviewed.</p>}
    {open&&<p className="notice">Submissions close at <strong>11:30 AM today</strong>.</p>}
    {data&&!open&&!closed&&<p className="notice">Submissions open when the event timer starts.</p>}
    {data&&!currentHouse&&<p role="status">This house is unavailable. <Link to="/game">Return to the village</Link></p>}
    {currentHouse&&<>
      {!houseParam&&<ProgramTabs label="Houses" value={String(currentHouse.house)} onChange={chooseHouse}
        tabs={houses.map(h=>({id:String(h.house),label:<HouseLabel house={h}/>}))}/>}
      <ol className="winter-trail" aria-label={`${currentHouse.name} tasks`}>
        {currentHouse.tasks.map(t=><li key={t.id}>
          <button type="button" className={`is-${taskState(t)}`} aria-current={t.id===task?.id?'step':undefined}
            aria-label={`Task ${t.order}, ${taskStateLabel(t)}`} onClick={()=>chooseTask(t.id)}>
            {t.order}<StateIcon state={taskState(t)}/>
          </button>
        </li>)}
      </ol>
      {task&&<section key={task.id} className="program-panel winter-task" id={`panel-${currentHouse.house}`} aria-labelledby="task-title">
        <p className="winter-task-meta">Task {task.order} · {task.points} points</p>
        <h2 id="task-title">{task.locked?'Still locked':task.title}</h2>
        {task.locked?<>
          <p>{closed?'Submissions are closed, so this task can no longer be unlocked.':`Send your proof for Task ${task.prerequisiteOrder} to unlock this one.`}</p>
          {next&&!closed&&<button type="button" className="winter-primary" onClick={()=>chooseTask(next.id)}>Go to Task {next.order}</button>}
        </>:<>
          {task.submission&&<Result task={task} closed={closed}/>}
          <p>{task.description}</p>
          {task.submission?<>
            {next&&!closed?<button type="button" className="winter-primary" onClick={()=>chooseTask(next.id)}>Go to Task {next.order}</button>
              :!next&&<p>You have sent all {currentHouse.total} tasks in this house.</p>}
          </>:closed?null:<form onSubmit={e=>submit(e,task.id)}>
            <label className="winter-proof-field">Your proof
              <textarea name="proof" required maxLength="2000" value={drafts[task.id]||''}
                onChange={e=>{const {value}=e.target;setDrafts(all=>({...all,[task.id]:value}));}}
                placeholder="Paste your Drive or YouTube link, plus any IDs or notes the task asks for."/>
            </label>
            <button className="winter-primary" disabled={busy||!open}>{busy?'Sending…':'Send for approval'}</button>
          </form>}
        </>}
      </section>}
    </>}
  </main>;
}
