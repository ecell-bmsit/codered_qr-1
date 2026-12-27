import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {CrMark} from './artwork/CrMark';
import {nextDesign,useTimerDesign} from './timerDesign';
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

const GLYPHS={
  0:'111101101101111',1:'010110010010111',2:'111001111100111',3:'111001111001111',4:'101101111001001',
  5:'111100111001111',6:'111100111101111',7:'111001001001001',8:'111101111101111',9:'111101111001111',
  '-':'000000111000000'
};

// A cell stays mounted while it stays lit, so only the blocks that changed drop in.
function BlockDigit({value}){
  return <span className="tb-digit">
    {[...(GLYPHS[value]||GLYPHS['-'])].map((on,i)=><i key={i}>{on==='1'&&<b style={{'--col':i%3}}/>}</i>)}
  </span>;
}

const PlainDigit=({value})=><span className="tv-digit">{value==='-'?'–':value}</span>;

function Clock({time,offline,dateTime,label,Digit}){
  return <div className="td-clock">
    <time className={offline?'is-offline':undefined} dateTime={dateTime} aria-label={label}>
      {time.split(':').map((pair,i)=><span className="td-pair" key={i} aria-hidden="true">
        {i>0&&<span className="td-colon"><b/><b/></span>}
        {[...pair].map((digit,j)=><Digit key={j} value={digit}/>)}
      </span>)}
    </time>
  </div>;
}

const art=name=>`/assets/christmas/${name}.svg`;
// Art, position across the ground (%), height and drop (both % of the village), hidden on narrow screens.
const VILLAGE=[
  ['BuildingProjects',21,66,3],['BuildingSocial',50,72,7],['BuildingGallery',79,66,1],
  ['FestiveLamp',35.5,50,3,true],['FestiveLamp',64.5,50,3,true],
  ['Snowman',91.5,44,1,true],['Reindeer',10,34,2,true]
];
const FIRS=[[2,58],[7.5,44],[29,40],[41,34],[59,36],[71,42],[88,48],[97,62]];
const FLAKES=Array.from({length:44},(_,i)=>({
  left:`${(i*37.7)%100}%`,'--size':`${3+i%4*1.6}px`,'--drift':`${(i%5-2)*18}px`,
  animationDuration:`${9+i%7*1.7}s`,animationDelay:`${-(i*1.93)%19}s`
}));

// Scattered by the golden ratio, so no rows or columns show.
const STARS=Array.from({length:70},(_,i)=>({
  left:`${(i*61.803)%100}%`,top:`${(i*i*7.31+i*13.7)%62}%`,'--size':`${1.5+i%5*.6}px`
}));

function VillageScene({left}){
  // Night at 24 hours left, full dawn at zero.
  const dawn=1-Math.min(1,left/86400);
  return <div className="tv-scene" aria-hidden="true">
    <div className="tv-stars" style={{opacity:1-dawn}}>{STARS.map((style,i)=><i key={i} style={style}/>)}</div>
    <div className="tv-dawn" style={{opacity:dawn}}/>
    <svg className="tv-hills" viewBox="0 0 1000 200" preserveAspectRatio="none">
      <path fill="#5f7fb8" d="M0 92Q120 20 270 74T560 58T820 66T1000 40V200H0Z"/>
      <path fill="#a9c4e6" d="M0 128Q180 78 380 112T760 100T1000 118V200H0Z"/>
    </svg>
    <div className="tv-village">
      {FIRS.map(([x,h])=><svg key={x} className="tv-fir" viewBox="0 0 60 90" style={{left:`${x}%`,height:`${h}%`}}>
        <path fill="#4a2c1d" d="M26 76h8v14h-8z"/>
        <path fill="#14503f" d="M30 0 48 32H40L54 56H44L60 80H0L16 56H6L20 32H12Z"/>
        <path fill="#eef6ff" d="M30 0 40 18 33 15 28 20 20 18ZM12 32h8l6-3 5 4 8-4 9 3-4-7H16ZM6 56h10l7-4 7 5 8-5 6 4h10l-5-8H11Z"/>
      </svg>)}
      {VILLAGE.map(([name,x,h,drop,wide])=><img key={name+x} src={art(name)} alt="" draggable="false"
        className={wide?'is-wide':undefined} style={{left:`${x}%`,height:`${h}%`,bottom:`-${drop}%`}}/>)}
    </div>
    <svg className="tv-ground" viewBox="0 0 1000 100" preserveAspectRatio="none">
      <path fill="#f3f8ff" d="M0 26Q160 4 330 20T680 16T1000 24V100H0Z"/>
      <path fill="#d5e5f8" d="M0 66Q220 40 470 62T1000 54V100H0Z"/>
    </svg>
    <div className="tv-snow">{FLAKES.map((style,i)=><i key={i} style={style}/>)}</div>
  </div>;
}

// Rendered over the cabinet, by the same component that keeps the clock.
export function TimerStage({design,time,left,offline,dateTime,label,notice,award,onDoubleClick}){
  const village=design==='village';
  return createPortal(<main className={`td-stage td-${design}`} aria-labelledby="timer-title" onDoubleClick={onDoubleClick}>
    {village&&<VillageScene left={left}/>}
    <div className="td-top">
      <h1 id="timer-title">CodeRed ’26</h1>
      {notice&&<p role="status">{notice.text}</p>}
    </div>
    <Clock time={time} offline={offline} dateTime={dateTime} label={label} Digit={village?PlainDigit:BlockDigit}/>
    <div className="td-foot">
      <TimerMark design={design} className="td-mark"/>
      {award&&<div key={award.id} className="td-award" role="status">
        <b>+{award.points}</b>
        <span><small>Task completed</small><strong>{award.name}</strong></span>
      </div>}
    </div>
  </main>,document.body);
}
