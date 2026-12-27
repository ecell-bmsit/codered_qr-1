import {useEffect,useRef,useState} from 'react';
import {api} from '../api';
import {TimerStage} from '../TimerDesigns';
import {DESIGNS,useTimerDesign} from '../timerDesign';

const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');

export function WinterTimer(){
  const design=useTimerDesign();
  const [event,setEvent]=useState(null),[now,setNow]=useState(Date.now());
  const [offset,setOffset]=useState(0),[failed,setFailed]=useState(false);
  const [notice,setNotice]=useState(null);
  const [awards,setAwards]=useState([]),seen=useRef(null);
  const preview=new URLSearchParams(window.location.search).get('preview');

  useEffect(()=>{
    if(preview==='award')setAwards([{id:'preview-1',points:75,name:'Asha Rao'}]);
    if(preview==='queue')setAwards([
      {id:'preview-1',points:75,name:'Asha Rao'},
      {id:'preview-2',points:50,name:'Rohan Mehta'},
      {id:'preview-3',points:100,name:'Meera Shah'}
    ]);
  },[preview]);

  useEffect(()=>{
    let active=true;
    const load=async()=>{
      try{
        const d=await api('/api/winter/public');
        if(!active)return;
        setEvent(d.event);
        setNotice(d.notice||null);
        setOffset(Date.parse(d.serverNow)-Date.now());
        setFailed(false);
        if(preview==='award'||preview==='queue')return;
        const fresh=seen.current?d.recent.filter(r=>!seen.current.has(r.id)).reverse():[];
        seen.current=new Set(d.recent.map(r=>r.id));
        if(fresh.length)setAwards(queue=>[...queue,...fresh]);
      }catch{
        if(active)setFailed(true);
      }
    };
    load();
    const poll=setInterval(load,2000),tick=setInterval(()=>setNow(Date.now()),1000);
    return()=>{active=false;clearInterval(poll);clearInterval(tick);};
  },[preview]);

  const liveNotice=notice&&Date.parse(notice.until)>now+offset?notice:null;
  const currentAward=awards[0]||null;
  useEffect(()=>{
    if(!currentAward||liveNotice)return;
    const id=setTimeout(()=>setAwards(queue=>queue[0]?.id===currentAward.id?queue.slice(1):queue),8000);
    return()=>clearTimeout(id);
  },[currentAward?.id,liveNotice]);

  const award=!liveNotice&&currentAward;
  const started=!!event?.started_at;
  const seconds=event?.ends_at?Math.max(0,Math.ceil((Date.parse(event.ends_at)-now-offset)/1000)):86400;
  const time=event?clock(seconds):'--:--:--';

  const toggleFullscreen=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});

  const label=`${time} remaining${failed?'. Connection unavailable.':''}`;
  const dateTime=started?event.ends_at:undefined;
  if(design!==DESIGNS[0])return <TimerStage design={design} time={time} left={seconds} offline={failed}
    dateTime={dateTime} label={label} notice={liveNotice} award={award} onDoubleClick={toggleFullscreen}/>;

  return <main className="channel tv-login tv-timer" aria-labelledby="timer-title" onDoubleClick={toggleFullscreen}>
    <div className="login-heading">
      <h1 id="timer-title"><span className="login-event-name">CodeRed ’26</span></h1>
      {liveNotice&&<p className="timer-notice" role="status">{liveNotice.text}</p>}
    </div>
    <time className={`timer-clock${failed?' is-offline':''}`} dateTime={dateTime} aria-label={label}>{time}</time>
    {award&&<div key={award.id} className="timer-award" role="status">
      <small>Task completed</small>
      <b>+{award.points}</b>
      <span><strong>{award.name}</strong></span>
    </div>}
  </main>;
}
