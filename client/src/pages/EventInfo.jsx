import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {rememberHome} from '../homeCache';
import {Paged,ProgramPanel,ProgramTabs} from '../Program';

const fields=[['participantId','Participant ID'],['teamId','Team'],['track','Track'],['hall','Hall'],['seatNumber','Seat']];

export function EventInfo(){
  const {user}=useAuth();
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [tab,setTab]=useState('seat');
  const [day,setDay]=useState(0);
  useEffect(()=>{api('/api/participants/event').then(event=>{setData(event);rememberHome(user?.userId,{event});}).catch(e=>setError(e.message));},[user?.userId]);
  const schedule=data?.schedule||[];
  const current=schedule[Math.min(day,schedule.length-1)];
  return <main className="shell narrow program-fit event-program">
    <header><div><h1>Your event checkpoint</h1></div><Link to="/">Back to hub</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    {!data&&!error&&<p className="tv-wait-line" role="status">Loading assignment…</p>}
    {data&&<>
      <ProgramTabs label="Event guide" value={tab} onChange={setTab}
        tabs={[{id:'seat',label:'Seat assignment'},{id:'schedule',label:'Schedule'}]}/>
      {tab==='seat'?<ProgramPanel id="seat" className="assignment">
        <dl>{fields.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{data.assignment[key]||'Not assigned'}</dd></div>)}</dl>
        <Link to="/seating">View seating plan</Link>
      </ProgramPanel>:<ProgramPanel id="schedule">
        {schedule.length===0?<div className="program-empty"><strong>Schedule not published yet</strong><p>Organizers will publish the confirmed December schedule here.</p></div>:<>
          {schedule.length>1&&<div className="program-chips" role="group" aria-label="Choose day">
            {schedule.map((item,index)=><button key={`${item.date}-${index}`} type="button" aria-pressed={index===day} onClick={()=>setDay(index)}>{item.label||`Day ${index+1}`}</button>)}
          </div>}
          <p className="program-caption">{current.label||`Day ${day+1}`} · {current.date}</p>
          <Paged key={day} label="Schedule" className="schedule-day" listClass="schedule-list" items={current.events||[]}
            render={(event,i)=><div className="schedule-row" key={`${event.time}-${i}`}><time>{event.time}</time><span><strong>{event.title}</strong>{event.location&&<small>{event.location}</small>}</span></div>}/>
        </>}
      </ProgramPanel>}
    </>}
  </main>;
}
