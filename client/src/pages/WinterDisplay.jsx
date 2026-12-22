import {useNavigate} from 'react-router-dom';
import {useEffect,useRef,useState} from 'react';
import {api} from '../api';
import {SET,drawSet} from '../artwork/winterSet';
import '../winter-display.css';

// 3x5 pixel font measured from the clock in christmas-eve-wide-720p.mp4 (0, 1, 2 and the colon are exact; the rest follow the same style).
const GLYPHS={
 '0':['111','101','101','101','111'],
 '1':['010','110','010','010','111'],
 '2':['110','001','010','100','111'],
 '3':['110','001','010','001','110'],
 '4':['101','101','111','001','001'],
 '5':['111','100','110','001','110'],
 '6':['011','100','111','101','111'],
 '7':['111','001','010','010','010'],
 '8':['111','101','111','101','111'],
 '9':['111','101','111','001','110'],
 '-':['000','000','111','000','000'],
 ':':['0','1','0','1','0'],
};
function pixelPath(text){
 let d='',x=0;
 for(const char of text){
  const rows=GLYPHS[char];
  rows.forEach((row,y)=>{for(let i=0;i<row.length;i++)if(row[i]==='1')d+=`M${x+i} ${y}h1v1h-1z`;});
  x+=rows[0].length+1;
 }
 return d;
}

export function WinterTimer(){
 const navigate=useNavigate();
 function back(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  if(window.history.state?.idx)navigate(-1);
  else navigate('/',{replace:true});
 }
 const video=useRef(null),set=useRef(null);
 const [event,setEvent]=useState(null),[now,setNow]=useState(Date.now());
 const [offset,setOffset]=useState(0),[failed,setFailed]=useState(false),[ready,setReady]=useState(false);
 // Approved challenge proofs waiting to be announced on the display, oldest first.
 const [awards,setAwards]=useState([]),seen=useRef(null);
 useEffect(()=>{
  let active=true;
  const load=async()=>{try{const d=await api('/api/winter/public');if(active){setEvent(d.event);setOffset(Date.parse(d.serverNow)-Date.now());setFailed(false);const fresh=seen.current?d.recent.filter(r=>!seen.current.has(r.id)).reverse():[];seen.current=new Set(d.recent.map(r=>r.id));if(fresh.length)setAwards(queue=>[...queue,...fresh]);}}catch{if(active)setFailed(true);}};
  load();const poll=setInterval(load,5000),tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>{active=false;clearInterval(poll);clearInterval(tick);};
 },[]);
 useEffect(()=>{
  const el=video.current,reduced=matchMedia('(prefers-reduced-motion: reduce)');
  el.muted=true;
  const sync=()=>{if(reduced.matches)el.pause();else el.play().catch(()=>{});};
  sync();reduced.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
  // The TV is drawn from code (artwork/winterSet.js), so it stays sharp at 2.5x. The countdown is shown on its glass.
  drawSet(set.current.getContext('2d'));
  return()=>{reduced.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync);};
 },[]);
 useEffect(()=>{if(!awards.length)return;const id=setTimeout(()=>setAwards(queue=>queue.slice(1)),7000);return()=>clearTimeout(id);},[awards]);
 // /timer?preview=award shows a sample announcement so it can be checked before the event.
 const award=awards[0]||(new URLSearchParams(window.location.search).get('preview')==='award'?{id:'preview',points:75,name:'Asha Rao',title:'Give the gift of feedback'}:null);
 const seconds=event?.ends_at?Math.max(0,Math.ceil((Date.parse(event.ends_at)-now-offset)/1000)):86400;
 const time=event?[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':'):'--:--:--';
 // Like the unset VCR clock in the original video, the readout blinks until the countdown is running, and again once it reaches zero.
 const blinking=!event?.ends_at||seconds===0;
 const toggleFullscreen=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.().catch(()=>{});
 return <main className="winter-display" onDoubleClick={toggleFullscreen}>
  <div className={`winter-stage${ready?' is-ready':''}`}>
   <video ref={video} className="winter-stage-video" src="/assets/christmas-eve-wide-720p.mp4" autoPlay muted loop playsInline preload="auto" onLoadedData={()=>setReady(true)} aria-label="Pixel art living room on Christmas Eve: a lit tree, snow falling outside the window, a crackling fireplace and a cat asleep on the rug"/>
   <div className="winter-set">
   <canvas ref={set} className="winter-set-art" width={SET.width} height={SET.height} aria-hidden="true"/>
   <svg className="winter-set-antenna" viewBox="0 -8 45 8" shapeRendering="crispEdges" aria-hidden="true"><path d={[0,1,2,3].map(k=>`M${20-k} ${-2-2*k}h1v2h-1zM${24+k} ${-2-2*k}h1v2h-1z`).join('')}/></svg>
   <time className={`winter-clock${blinking?' is-blinking':''}${failed?' is-offline':''}`} aria-label={failed?'Connection unavailable. Timer may be out of date.':`${time} remaining`} title={failed?'Connection unavailable':undefined}>
    <span className="winter-clock-text">{time}</span>
    <span className="winter-clock-lit" aria-hidden="true">
     <svg viewBox="0 0 27 5" shapeRendering="crispEdges"><path d={pixelPath(time)}/></svg>
    </span>
   </time>
   </div>
  </div>
  {award&&<div key={award.id} className="winter-award-note" role="status"><b>+{award.points}</b><span><strong>{award.name}</strong><small>{award.title}</small></span></div>}
  <button type="button" className="winter-back" onClick={back} onDoubleClick={e=>e.stopPropagation()}>
   <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 12H4m7-7-7 7 7 7"/></svg>Back
  </button>
  <button className="winter-fullscreen" aria-label="Toggle fullscreen" onClick={toggleFullscreen}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/></svg></button>
 </main>;
}
