import {useEffect,useRef,useState} from 'react';
import {Link,Navigate,useLocation,useNavigate,useParams} from 'react-router-dom';
import {Icon,eventName} from '../arcade';
import {useAuth} from '../auth';
import {games,createGame,input,step} from './games.js';
import {draw} from './draw.js';
import {CabinetGlass} from '../artwork/ArcadeCabinet';
import {api} from '../api';
import './games.css';

function bestKey(user,id){return 'codered:games:'+user.userId+':'+id;}
function bestScore(user,id){
  try{return localStorage.getItem(bestKey(user,id));}catch{return null;}
}
function record(user,s){
  if(s.id==='memory'&&s.pairs.size!==16)return;
  const best=bestScore(user,s.id);
  if(best!==null&&(s.id==='memory'?s.score>=Number(best):s.score<=Number(best)))return;
  try{localStorage.setItem(bestKey(user,s.id),s.score);}catch{}
}
function Preview({game,user,index}){
  const canvas=useRef(null);
  useEffect(()=>{draw(canvas.current.getContext('2d'),createGame(game.id),true);},[game]);
  const best=bestScore(user,game.id);
  return <Link className="gc-card" state={{fromLobby:true}} style={{'--accent':game.color}} to={'/games/'+game.id}>
    <span className="gc-number">0{index+1}</span>
    <canvas width="400" height="400" ref={canvas} aria-hidden="true"/>
    <strong>{game.name}</strong>
    <span className="gc-best">{best===null?'Play now':'Best: '+best+(game.id==='memory'?' turns':'')}</span>
    <Icon name="arrow"/>
  </Link>;
}
function scoreLine(s){
  if(s.id==='pong')return 'You '+s.score+' : '+s.opponent+' CPU';
  if(s.id==='bricks')return s.score+'/32 bricks · '+s.lives+(s.lives===1?' life':' lives');
  if(s.id==='memory')return s.pairs.size/2+'/8 pairs · '+s.score+(s.score===1?' turn':' turns');
  return 'Score '+s.score;
}
function GameLeaderboard({game,user,revision}){
  const [leaders,setLeaders]=useState([]),[error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    const load=()=>api(`/api/games/${game.id}/leaderboard`).then(data=>{if(active){setLeaders(data.leaders);setError('');}}).catch(e=>{if(active)setError(e.message);});
    load();const timer=setInterval(load,15000);
    return ()=>{active=false;clearInterval(timer);};
  },[game.id,revision]);
  return <section className="gc-leaders" aria-label={`${game.name} leaderboard`}><h2>Leaderboard</h2>
    <p>{game.id==='memory'?'Fewest turns wins':'Highest score wins'} · Updates every 15 seconds</p>
    {error?<p role="alert">{error}</p>:leaders.length?<ol>{leaders.map(player=><li key={player.id} className={player.id===user.userId?'is-you':''}><b>#{player.rank}</b><span>{player.name}</span><strong>{player.score}{game.id==='memory'?' turns':''}</strong></li>)}</ol>:<p>Be the first to set a score.</p>}
  </section>;
}
const arrows={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
function Play({game,user}){
  const canvas=useRef(null),engine=useRef(null);
  const [phase,setPhase]=useState('ready');
  const [score,setScore]=useState('');
  const [ending,setEnding]=useState('');
  const [revision,setRevision]=useState(0),[saveError,setSaveError]=useState('');
  const memory=game.id==='memory',snake=game.id==='snake';
  useEffect(()=>{
    const board=canvas.current,ctx=board.getContext('2d');
    let dirty=true;
    let state=createGame(game.id),mode='ready',frame,last,elapsed=0,drag=null,previous='';
    const held=new Set();
    function paint(){
      draw(ctx,state);
      dirty=false;
      const line=scoreLine(state);
      if(previous!==line){previous=line;setScore(line);}
    }
    function change(next){
      mode=next;setPhase(next);held.clear();drag=null;
      cancelAnimationFrame(frame);
      if(next==='playing'){
        last=performance.now();elapsed=0;frame=requestAnimationFrame(loop);
        board.focus({preventScroll:true});
      }
    }
    function loop(now){
      elapsed+=Math.min(.1,(now-last)/1000);last=now;
      const axis=Number(held.has('right'))-Number(held.has('left'));
      const head=state.body?.[0],faces=state.flipped?.length;
      while(elapsed>=1/120){step(state,1/120,axis);elapsed-=1/120;}
      if(dirty||(!snake&&!memory)||head!==state.body?.[0]||faces!==state.flipped?.length||state.end)paint();
      if(state.end){
        record(user,state);setEnding(state.end);change('finished');
        api(`/api/games/${game.id}/score`,{method:'POST',body:JSON.stringify({score:state.score})})
          .then(()=>{setSaveError('');setRevision(n=>n+1);}).catch(e=>setSaveError(`Score could not be shared: ${e.message}`));
      }else frame=requestAnimationFrame(loop);
    }
    function toggle(){
      if(mode==='finished'){state=createGame(game.id);paint();}
      change(mode==='playing'?'paused':'playing');
    }
    function pause(){if(mode==='playing')change('paused');}
    function key(e){
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      dirty=true;
      const dir=arrows[e.key];
      if(dir&&mode==='playing'){
        e.preventDefault();held.add(dir);
        if(!e.repeat&&(snake||memory))input(state,dir);
      }else if(e.key==='Escape'||e.key==='p'){
        if(!e.repeat&&(mode==='playing'||mode==='paused'))toggle();
      }else if((e.key===' '||e.key==='Enter')&&!e.target.closest('a,button')){
        e.preventDefault();
        if(e.repeat)return;
        if(memory&&mode==='playing')input(state,'flip');
        else if(e.key===' '||mode!=='playing')toggle();
      }
    }
    function release(e){held.delete(arrows[e.key]);}
    function point(e,first){
      if(mode!=='playing'||!e.isPrimary)return;
      const rect=board.getBoundingClientRect();
      const x=(e.clientX-rect.left)*400/rect.width,y=(e.clientY-rect.top)*400/rect.height;
      if(first){board.setPointerCapture(e.pointerId);drag={x,y};}
      if(!drag)return;
      if(memory){
        if(first)dirty=true;
        if(first&&x>=0&&x<400&&y>=0&&y<400)input(state,Math.floor(y/100)*4+Math.floor(x/100));
      }else if(snake){
        const dx=x-drag.x,dy=y-drag.y;
        if(Math.max(Math.abs(dx),Math.abs(dy))>18){
          input(state,Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');drag={x,y};
        }
      }else input(state,x);
    }
    engine.current={toggle,pause,point,stop:()=>{drag=null;},turn:dir=>input(state,dir)};
    paint();
    window.addEventListener('keydown',key);
    window.addEventListener('keyup',release);
    window.addEventListener('blur',pause);
    document.addEventListener('visibilitychange',pause);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown',key);
      window.removeEventListener('keyup',release);
      window.removeEventListener('blur',pause);
      document.removeEventListener('visibilitychange',pause);
    };
  },[game,user.userId,memory,snake]);
  const best=bestScore(user,game.id);
  return <section className="gc-play" style={{'--accent':game.color}}>
    <div className="gc-info">
      <h1>{game.name}</h1>
      <p>{game.goal}</p><p>{game.keys}</p>
      <div className="gc-score"><strong>{score}</strong><span>Best {best??'—'}</span></div>
      {saveError&&<p role="alert">{saveError}</p>}
      {phase==='playing'&&<button className="gc-action" onPointerUp={e=>{if(e.pointerType==='touch')engine.current.pause();}}
        onClick={()=>engine.current.pause()}>Pause</button>}
    </div>
    <div className="gc-board">
      <canvas width="400" height="400" ref={canvas} tabIndex={0} aria-label={game.name+'. '+game.keys}
        onPointerDown={e=>engine.current.point(e,true)} onPointerMove={e=>engine.current.point(e,false)}
        onLostPointerCapture={()=>engine.current.stop()}/>
      {phase!=='playing'&&<div className="gc-overlay">
        {phase!=='ready'&&<strong role="status">{phase==='finished'?ending:'Paused'}</strong>}
        <button className="gc-action" onClick={()=>engine.current.toggle()}>{phase==='paused'?'Resume':phase==='finished'?'Play again':'Start game'}</button>
      </div>}
    </div>
    {snake&&<div className="gc-pad">{['left','up','down','right'].map((dir,i)=><button key={dir} aria-label={dir} disabled={phase!=='playing'} onClick={()=>engine.current.turn(dir)}>{['←','↑','↓','→'][i]}</button>)}</div>}
    <GameLeaderboard game={game} user={user} revision={revision}/>
  </section>;
}

export function GamingCorner(){
  const {user}=useAuth();
  const {id}=useParams();
  const location=useLocation();
  const navigate=useNavigate();
  const game=games.find(g=>g.id===id);
  if(id&&!game)return <Navigate replace to="/games"/>;
  if(!game)return <main className="gc-lobby">
    <h1>Gaming <span>Corner</span></h1>
    <nav aria-label="Choose a game">{games.map((g,i)=><Preview key={g.id} index={i} game={g} user={user}/>)}</nav>
    <p>Each game has a shared leaderboard. Games do not affect Winter Challenge points.</p>
  </main>;
  return <main className="arc-world gc">
    <CabinetGlass/>
    <header className="gc-header">
      <Link to="/games" replace onClick={e=>{
        if(location.state?.fromLobby&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){
          e.preventDefault();navigate(-1);
        }
      }}><Icon name="back"/>All games</Link>
      <span>{eventName}</span>
    </header>
    <Play key={game.id} game={game} user={user}/>
  </main>;
}
