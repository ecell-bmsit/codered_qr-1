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
 const [busy,setBusy]=useState(false),[review,setReview]=useState([]),[award,setAward]=useState(null),[confirmStart,setConfirmStart]=useState(false),[confirmReset,setConfirmReset]=useState(false);
 const [hours,setHours]=useState('24'),[minutes,setMinutes]=useState('00'),[seconds,setSeconds]=useState('00');
 const [noticeText,setNoticeText]=useState(''),[noticeMinutes,setNoticeMinutes]=useState('0'),[noticeSeconds,setNoticeSeconds]=useState('30');
 const [reviewStatus,setReviewStatus]=useState(null);
 const seen=useRef(null),editingTime=useRef(false);
 // A refresh that began before a decision can finish after it. Reviewed proofs never return to pending, so keep them hidden.
 const reviewed=useRef(new Set());
 const isAdmin=user?.role==='admin';
 async function load(){
  try{
   const d=await api('/api/winter');
   setOffset(Date.parse(d.serverNow)-Date.now());setData(d);
   if(seen.current&&d.recent.some(r=>!seen.current.has(r.id)))setAward(d.recent.find(r=>!seen.current.has(r.id)));
   seen.current=new Set(d.recent.map(r=>r.id));
   const r=await api('/api/winter/review');setReview(r.submissions.filter(s=>!reviewed.current.has(s.id)));
   if(!editingTime.current){
    const left=d.event?.ends_at?Math.max(0,Math.ceil((Date.parse(d.event.ends_at)-Date.parse(d.serverNow))/1000)):86400;
    setHours(String(Math.floor(left/3600)));
    setMinutes(String(Math.floor(left%3600/60)).padStart(2,'0'));
    setSeconds(String(left%60).padStart(2,'0'));
   }
   return true;
  }catch(e){setError(e.message);return false;}
 }
 useEffect(()=>{
  const refresh=async()=>{if(await load())setError(current=>current.startsWith('Action failed')?current:'');};
  refresh();const poll=setInterval(refresh,5000),tick=setInterval(()=>setNow(Date.now()),1000);
  return()=>{clearInterval(poll);clearInterval(tick);};
 },[]);
 useEffect(()=>{if(!award)return;const id=setTimeout(()=>setAward(null),7000);return()=>clearTimeout(id);},[award]);
 async function action(name,submission,note,extra){
  setBusy(true);
  try{await api('/api/winter/action',{method:'POST',body:JSON.stringify({action:name,submission,note,...extra})});setError('');setConfirmStart(false);setConfirmReset(false);await load();return true;}
  catch(e){setError(`Action failed: ${e.message}`);return false;}
  finally{setBusy(false);}
 }
 async function decide(proof,decision,note){
  setBusy(true);setReviewStatus(null);
  const label=`${proof.participants?.name} / ${proof.tasks?.title}`;
  const remove=()=>{reviewed.current.add(proof.id);setReview(list=>list.filter(s=>s.id!==proof.id));};
  try{
   await api('/api/winter/action',{method:'POST',body:JSON.stringify({action:decision,submission:proof.id,note})});
   remove();
   setReviewStatus({ok:true,text:decision==='approved'?`Saved: ${label} approved, +${proof.tasks?.points} points.`:`Saved: ${label} rejected.`});
  }catch(e){
   if(e.message==='Proof already reviewed or missing'){remove();setReviewStatus({ok:true,text:`${label} was already reviewed.`});}
   else setReviewStatus({ok:false,id:proof.id,text:`Not saved: ${e.message} Try again.`});
  }finally{setBusy(false);}
  load();
 }
 const event=data?.event;
 const started=!!event?.started_at,final=!!event?.finalized_at;
 const remaining=event?.ends_at?Math.max(0,Math.ceil((Date.parse(event.ends_at)-now-offset)/1000)):86400;
 const ended=started&&remaining===0;
 const liveNotice=data?.notice&&Date.parse(data.notice.until)>now+offset?data.notice:null;
 const noticeLeft=liveNotice?Math.max(0,Math.ceil((Date.parse(liveNotice.until)-now-offset)/1000)):0;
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
       <p className="winter-ctl-hint">This starts the shared 24-hour countdown on every /timer screen right now.</p>
       <button disabled={busy} onClick={()=>action('start')}>{busy?'Starting…':'Yes, start now'}</button>
       <button className="winter-ctl-quiet" disabled={busy} onClick={()=>setConfirmStart(false)}>Cancel</button>
      </>}
     </div>}
     {data&&isAdmin&&<form className="winter-ctl-set" onFocus={()=>{editingTime.current=true;}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))editingTime.current=false;}} onSubmit={e=>{e.preventDefault();editingTime.current=false;action('set',null,null,{hours:Number(hours),minutes:Number(minutes),seconds:Number(seconds)});}}>
      <p className="winter-ctl-hint">Set the remaining time on every timer screen.</p>
      <label>Hours<input name="hours" inputMode="numeric" min="0" max="99" value={hours} onChange={e=>setHours(e.target.value.replace(/\D/g,'').slice(0,2))} required/></label>
      <label>Minutes<input name="minutes" inputMode="numeric" min="0" max="59" value={minutes} onChange={e=>setMinutes(e.target.value.replace(/\D/g,'').slice(0,2))} required/></label>
      <label>Seconds<input name="seconds" inputMode="numeric" min="0" max="59" value={seconds} onChange={e=>setSeconds(e.target.value.replace(/\D/g,'').slice(0,2))} required/></label>
      <button disabled={busy}>{busy?'Saving…':'Apply time'}</button>
     </form>}
     {data&&isAdmin&&<form className="winter-ctl-notice" onSubmit={async e=>{e.preventDefault();if(await action('notice',null,null,{message:noticeText,minutes:Number(noticeMinutes),seconds:Number(noticeSeconds)}))setNoticeText('');}}>
      <h3>Timer message</h3>
      {data.noticeWarning&&<p className="winter-ctl-hint" role="status">{data.noticeWarning}</p>}
      <p className="winter-ctl-hint">Show a custom message on every timer screen for a set time.</p>
      {liveNotice&&<p className="winter-ctl-live">On the timer now: {liveNotice.text} · {clock(noticeLeft)} left</p>}
      <label>Message<textarea name="message" maxLength="160" rows="3" value={noticeText} onChange={e=>setNoticeText(e.target.value)} placeholder="Lunch is ready in the lobby" required/></label>
      <div className="winter-ctl-set">
       <label>Minutes<input name="noticeMinutes" inputMode="numeric" min="0" max="99" value={noticeMinutes} onChange={e=>setNoticeMinutes(e.target.value.replace(/\D/g,'').slice(0,2))} required/></label>
       <label>Seconds<input name="noticeSeconds" inputMode="numeric" min="0" max="59" value={noticeSeconds} onChange={e=>setNoticeSeconds(e.target.value.replace(/\D/g,'').slice(0,2))} required/></label>
       <button disabled={busy}>{busy?'Sending…':'Show on timer'}</button>
       {liveNotice&&<button type="button" className="winter-ctl-quiet" disabled={busy} onClick={()=>action('clear-notice')}>Delete message</button>}
      </div>
     </form>}
     {data&&isAdmin&&started&&<div className="winter-ctl-actions">
      {!confirmReset?<button className="winter-ctl-quiet" disabled={busy} onClick={()=>setConfirmReset(true)}>Reset countdown</button>:<>
       <p className="winter-ctl-hint">This clears the start time so you can start a new 24-hour countdown. Challenge scores stay as they are.</p>
       <button disabled={busy} onClick={()=>action('reset')}>{busy?'Resetting…':'Yes, reset countdown'}</button>
       <button className="winter-ctl-quiet" disabled={busy} onClick={()=>setConfirmReset(false)}>Cancel</button>
      </>}
     </div>}
     {data&&ended&&!final&&<p className="winter-ctl-hint">The countdown has ended. Results lock automatically.</p>}
     {data&&final&&<p className="winter-ctl-hint">Results locked when the countdown ended. Organizers can arrange merch collection.</p>}
     {data&&!isAdmin&&!started&&<p className="winter-ctl-hint">An administrator starts the countdown. You can review proofs below once it is running.</p>}
    </section>
    <section id="review" tabIndex={-1} className="winter-ctl-panel" aria-labelledby="winter-ctl-review">
     <h2 id="winter-ctl-review">Winter challenge proofs{review.length>0&&` / ${review.length} pending`}</h2>
     {reviewStatus?.ok&&<p className="winter-ctl-live" role="status">{reviewStatus.text}</p>}
     {review.length===0&&<p className="winter-ctl-hint">{data?'Nothing waiting. New proofs appear here within 5 seconds of being submitted.':'Loading…'}</p>}
     {review.map(s=><form key={s.id} className="winter-review" onSubmit={e=>{e.preventDefault();decide(s,e.nativeEvent.submitter.value,new FormData(e.currentTarget).get('note'));}}>
      <h3>{s.participants?.name} / {s.tasks?.title} / {s.tasks?.points} points</h3>
      <p className="winter-proof">{s.proof_text}</p>
      {reviewStatus?.id===s.id&&<p className="winter-ctl-alert" role="alert">{reviewStatus.text}</p>}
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
    <footer>{final?'Results locked.':ended?'Locking results…':'Refreshes every 5 seconds.'}<small>Ties: earliest final submission, then participant ID.</small></footer>
   </aside>
  </div>
  {award&&<div className="winter-award" role="status"><strong>+{award.points} points for {award.name}</strong><span>{award.title} / approved!</span></div>}
 </main>;
}
