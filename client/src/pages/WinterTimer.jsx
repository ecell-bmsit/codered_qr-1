import {useEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import '../winter.css';
import '../winter-control.css';

const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
const when=iso=>new Date(iso).toLocaleString([], {weekday:'short',hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});

export function WinterControl(){
 const {user}=useAuth();
 const {hash}=useLocation();
 useEffect(()=>{
  if(hash==='#review')document.getElementById('review')?.focus();
 },[hash]);
 const [data,setData]=useState(null),[error,setError]=useState(''),[now,setNow]=useState(Date.now()),[offset,setOffset]=useState(0);
 const [busy,setBusy]=useState(false),[review,setReview]=useState([]),[award,setAward]=useState(null),[confirmStart,setConfirmStart]=useState(false);
 const seen=useRef(null);
 const isAdmin=user?.role==='admin';
 async function load(){
  try{
   const d=await api('/api/winter');
   setOffset(Date.parse(d.serverNow)-Date.now());setData(d);
   if(seen.current&&d.recent.some(r=>!seen.current.has(r.id)))setAward(d.recent.find(r=>!seen.current.has(r.id)));
   seen.current=new Set(d.recent.map(r=>r.id));
   const r=await api('/api/winter/review');setReview(r.submissions);
   return true;
  }catch(e){setError(e.message);return false;}
 }
 useEffect(()=>{
  const refresh=async()=>{if(await load())setError(current=>current.startsWith('Action failed')?current:'');};
  refresh();const poll=setInterval(refresh,5000),tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>{clearInterval(poll);clearInterval(tick);};
 },[]);
 useEffect(()=>{if(!award)return;const id=setTimeout(()=>setAward(null),7000);return()=>clearTimeout(id);},[award]);
 async function action(name,submission,note){
  setBusy(true);
  try{await api('/api/winter/action',{method:'POST',body:JSON.stringify({action:name,submission,note})});setError('');setConfirmStart(false);await load();return true;}
  catch(e){setError(`Action failed: ${e.message}`);return false;}
  finally{setBusy(false);}
 }
 const event=data?.event;
 const started=!!event?.started_at,final=!!event?.finalized_at;
 const remaining=event?.ends_at?Math.max(0,Math.ceil((Date.parse(event.ends_at)-now-offset)/1000)):86400;
 const ended=started&&remaining===0;
 const status=!data?'Connecting':final?'Results locked':ended?'Time is up':started?'Countdown running':'Not started';
 const pending=data?.pending||0;
 return <main className="winter-screen winter-ctl-page">
  <header className="winter-nav"><Link to="/">CODERED / TIMER CONTROL</Link><nav><Link to="/">Back</Link><a href="/timer" target="_blank" rel="noreferrer">Open timer display</a></nav></header>
  <div className="winter-ctl">
   <div className="winter-ctl-main">
    <section className="winter-ctl-panel" aria-labelledby="winter-ctl-event">
     <h2 id="winter-ctl-event">Event countdown</h2>
     <p className={`winter-ctl-status${started&&!ended?' is-live':''}`}><i aria-hidden="true"/>{status}</p>
     <time className="winter-ctl-time" aria-label={`${clock(remaining)} remaining`}>{data?clock(remaining):'--:--:--'}</time>
     {started&&<dl className="winter-ctl-facts"><div><dt>Started</dt><dd>{when(event.started_at)}</dd></div><div><dt>{ended?'Ended':'Ends'}</dt><dd>{when(event.ends_at)}</dd></div>{final&&<div><dt>Results locked</dt><dd>{when(event.finalized_at)}</dd></div>}</dl>}
     {error&&<div role="alert" className="winter-ctl-alert">{error}<button onClick={async()=>{if(await load())setError('');}}>Retry</button></div>}
     {data&&isAdmin&&!started&&<div className="winter-ctl-actions">
      {!confirmStart?<button disabled={busy} onClick={()=>setConfirmStart(true)}>Start the 24-hour countdown</button>:<>
       <p className="winter-ctl-hint">This starts the shared countdown on every screen right now. It cannot be paused, reset or restarted from here.</p>
       <button disabled={busy} onClick={()=>action('start')}>{busy?'Starting…':'Yes, start now'}</button>
       <button className="winter-ctl-quiet" disabled={busy} onClick={()=>setConfirmStart(false)}>Cancel</button>
      </>}
     </div>}
     {data&&isAdmin&&started&&!final&&<div className="winter-ctl-actions">
      <button disabled={busy||!ended||pending>0} onClick={()=>action('finalize')}>Lock final leaderboard</button>
      <p className="winter-ctl-hint">{!ended?'Available once the countdown reaches zero.':pending>0?`Review the ${pending} pending proof${pending===1?'':'s'} first.`:'Ready. Locking stops any further point changes.'}</p>
     </div>}
     {data&&final&&<p className="winter-ctl-hint">Results are locked. Organizers can arrange merch collection.</p>}
     {data&&!isAdmin&&!started&&<p className="winter-ctl-hint">An administrator starts the countdown. You can review proofs below once it is running.</p>}
    </section>
    <section id="review" tabIndex={-1} className="winter-ctl-panel" aria-labelledby="winter-ctl-review">
     <h2 id="winter-ctl-review">Winter challenge proofs{review.length>0&&` / ${review.length} pending`}</h2>
     {review.length===0&&<p className="winter-ctl-hint">{data?'Nothing waiting. New proofs appear here within 5 seconds of being submitted.':'Loading…'}</p>}
     {review.map(s=><form key={s.id} className="winter-review" onSubmit={e=>{e.preventDefault();action(e.nativeEvent.submitter.value,s.id,new FormData(e.currentTarget).get('note'));}}>
      <h3>{s.participants?.name} / {s.tasks?.title} / {s.tasks?.points} points</h3>
      <p className="winter-proof">{s.proof_text}</p>
      <label>Review note<input name="note" maxLength="500" placeholder="Required when rejecting"/></label>
      <div><button disabled={busy} value="approved">Approve points</button><button className="winter-ctl-quiet" disabled={busy} value="rejected">Reject proof</button></div>
     </form>)}
    </section>
   </div>
   <aside className="winter-ledger">
    <h2>{final?'Final results':'Live standings'}</h2>
    <div className="winter-rule">PARTICIPANT <span>POINTS</span></div>
    {!data&&!error&&<p>Loading standings…</p>}
    {data?.leaderboard.length===0&&<div className="winter-empty"><strong>No points yet.</strong><p>Participants appear here once a proof is approved.</p></div>}
    <ol className="winter-ranks">{data?.leaderboard.map(p=><li key={p.id}><span>{String(p.rank).padStart(2,'0')}</span><div><strong>{p.name}</strong><small>{p.participantId} / {p.completed} cleared</small></div><b>{p.points}</b></li>)}</ol>
    <footer>{final?'Results locked.':ended?`${pending} proof${pending===1?'':'s'} awaiting review before final results.`:'Refreshes every 5 seconds.'}<small>Ties: earliest final approval, then participant ID.</small></footer>
   </aside>
  </div>
  {award&&<div className="winter-award" role="status"><strong>+{award.points} points for {award.name}</strong><span>{award.title} / approved!</span></div>}
 </main>;
}
