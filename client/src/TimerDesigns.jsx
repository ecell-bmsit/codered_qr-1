import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {CrMark} from './artwork/CrMark';
import {DesertScene,DoomsdayScene} from './artwork/TimerScenes';
import {nextDesign,useTimerDesign} from './timerDesign';
import '@fontsource/anton/400.css';
import '@fontsource/michroma/400.css';
import './timer-designs.css';

let pressed=false;

// The CR logo at the bottom left. Each design draws its own, so keyboard focus
// follows the press from one to the next.
export function TimerMark({design,className,children}){
  const current=useTimerDesign(),button=useRef(null);
  useEffect(()=>{
    if(!pressed||current!==design)return;
    pressed=false;
    button.current.focus({preventScroll:true});
  },[current,design]);
  return <button ref={button} type="button" className={className} aria-label="CodeRed logo: change timer design"
    title="Change timer design" onDoubleClick={event=>event.stopPropagation()}
    onClick={()=>{pressed=true;nextDesign();}}>{children||<CrMark/>}</button>;
}

const Digit=({value})=><span className="td-digit">{value==='-'?'–':value}</span>;

function Clock({time,offline,dateTime,label}){
  return <div className="td-clock">
    <time className={offline?'is-offline':undefined} dateTime={dateTime} aria-label={label}>
      {time.split(':').map((pair,i)=><span className="td-pair" key={i} aria-hidden="true">
        {i>0&&<span className="td-colon"><b/><b/></span>}
        {[...pair].map((digit,j)=><Digit key={j} value={digit}/>)}
      </span>)}
    </time>
  </div>;
}

// Rendered over the cabinet, by the same component that keeps the clock.
export function TimerStage({design,time,left,offline,dateTime,label,notice,award,onDoubleClick}){
  // 0 with 24 hours left, 1 when time is up. Both scenes move with it.
  const spent=1-Math.min(1,left/86400);
  const Scene=design==='doomsday'?DoomsdayScene:DesertScene;
  return createPortal(<main className={`td-stage td-${design}`} aria-labelledby="timer-title" onDoubleClick={onDoubleClick}>
    <Scene spent={spent}/>
    <div className="td-top">
      <h1 id="timer-title">CodeRed ’26</h1>
      {notice&&<p role="status">{notice.text}</p>}
    </div>
    <Clock time={time} offline={offline} dateTime={dateTime} label={label}/>
    <div className="td-foot">
      <TimerMark design={design} className="td-mark"/>
      {award&&<div key={award.id} className="td-award" role="status">
        <b>+{award.points}</b>
        <span><small>Task completed</small><strong>{award.name}</strong></span>
      </div>}
    </div>
  </main>,document.body);
}
