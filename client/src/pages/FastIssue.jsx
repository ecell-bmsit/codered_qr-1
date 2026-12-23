import {VolunteerQrCamera} from './VolunteerQrCamera';
import {useEffect,useRef,useState} from 'react';
import {api} from '../api';
import {coderedBadgeNumber} from '../printedQr';
import {remaining} from '../resourceGroups';

const TOKEN_IN_URL=/\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/;
const TOKEN=/^[A-Za-z0-9_-]{32}$/;
function tokenFromPaste(value){
  const raw=String(value||'').trim();
  try{
    const url=new URL(raw);
    const match=url.pathname.match(/^\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/);
    if(match)return match[1];
  }catch{}
  return TOKEN.test(raw)?raw:'';
}

function blockReason(resource,action){
  if(!resource)return '';
  if(action==='return')return resource.can_return?'':'No active claim to return.';
  if(resource.distributed_quantity>=resource.total_quantity)return 'This item is out of stock.';
  if(resource.claim_count>=resource.claim_limit)return `Claim limit reached (${resource.claim_count}/${resource.claim_limit}).`;
  return '';
}

export function FastIssue({resources:given,onResources,empty='No items on this page.',allowReturn=false}){
  const [loaded,setLoaded]=useState(given||null);
  const [armed,setArmed]=useState(null);
  const [action,setAction]=useState('claim');
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [paste,setPaste]=useState('');
  const [cameraOn,setCameraOn]=useState(false);
  const [log,setLog]=useState([]);
  const [error,setError]=useState('');
  const recent=useRef(new Map());
  const lookupSeq=useRef(0);
  const audio=useRef(null);
  const issueRef=useRef(null);
  const revokeRef=useRef(null);
  const pendingRef=useRef(null);
  const armedRef=useRef(null);
  const busyRef=useRef(false);
  pendingRef.current=pending;
  armedRef.current=armed;
  busyRef.current=busy;
  const resources=given||loaded;

  useEffect(()=>{
    if(given)return;
    api('/api/operations/resources').then(r=>setLoaded(r.resources)).catch(e=>setError(e.message));
  },[given]);
  useEffect(()=>{setArmed(null);setPending(null);},[given]);
  useEffect(()=>{if(!allowReturn)setAction('claim');},[allowReturn]);
  useEffect(()=>{
    if(pending?.status!=='ready')return;
    const blocked=blockReason(pending.resource,action);
    (blocked?revokeRef:issueRef).current?.focus();
  },[pending,action]);

  function beep(ok){
    navigator.vibrate?.(ok?100:[80,60,80]);
    const ctx=audio.current;if(!ctx)return;
    const osc=ctx.createOscillator();const gain=ctx.createGain();
    osc.frequency.value=ok?880:220;gain.gain.value=0.15;
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+(ok?0.12:0.3));
  }
  const push=(ok,text)=>{beep(ok);setLog(current=>[{id:crypto.randomUUID(),ok,text},...current].slice(0,8));};

  function updateStock(resourceId,delta){
    const apply=list=>list.map(r=>r.id===resourceId?{...r,distributed_quantity:r.distributed_quantity+delta}:r);
    if(given)onResources?.(apply);
    else setLoaded(apply);
  }

  async function inspect(token){
    const current=armedRef.current;
    if(!current||busyRef.current)return;
    const open=pendingRef.current;
    if(open?.token===token&&open.status!=='error')return;
    const key=`${token}:${current.id}`;
    if(Date.now()-(recent.current.get(key)||0)<2500)return;
    const seq=++lookupSeq.current;
    setError('');
    setPending({token,status:'loading'});
    try{
      const body=await api(`/api/nfc/tags/${encodeURIComponent(token)}/check?resourceId=${encodeURIComponent(current.id)}`);
      if(seq!==lookupSeq.current)return;
      beep(true);
      setPending({token,status:'ready',participant:body.participant,resource:body.resource});
    }catch(e){
      if(seq!==lookupSeq.current)return;
      beep(false);
      setPending({token,status:'error',error:e.message});
    }
  }

  async function inspectQr(number){
    const current=armedRef.current;
    if(!current||busyRef.current)return;
    const open=pendingRef.current;
    if(open?.number===number&&open.status!=='error')return;
    const key=`${number}:${current.id}`;
    if(Date.now()-(recent.current.get(key)||0)<2500)return;
    const seq=++lookupSeq.current;
    setError('');
    setPending({number,status:'loading'});
    try{
      const body=await api(`/api/qr/${encodeURIComponent(number)}/check?resourceId=${encodeURIComponent(current.id)}`);
      if(seq!==lookupSeq.current)return;
      beep(true);
      setPending({number,status:'ready',participant:body.participant,resource:body.resource});
    }catch(e){
      if(seq!==lookupSeq.current)return;
      beep(false);
      setPending({number,status:'error',error:e.message});
    }
  }

  async function arm(resource){
    setError('');
    try{audio.current||=new AudioContext();}catch{}
    if(armed?.id===resource.id){
      lookupSeq.current+=1;
      setPending(null);
      setArmed(null);
      return;
    }
    lookupSeq.current+=1;
    setPending(null);
    setArmed(resource);
  }

  function revoke(){
    lookupSeq.current+=1;
    setPending(null);
    setBusy(false);
  }

  async function confirm(){
    if(!armed||!pending||pending.status!=='ready'||busy)return;
    const blocked=blockReason(pending.resource,action);
    if(blocked)return;
    setBusy(true);
    setError('');
    try{
      const result=pending.number
        ?await api(`/api/qr/${encodeURIComponent(pending.number)}/action`,{method:'POST',body:JSON.stringify({resourceId:armed.id,action,requestId:crypto.randomUUID()})})
        :await api('/api/nfc/volunteer-action',{method:'POST',body:JSON.stringify({token:pending.token,resourceId:armed.id,action,requestId:crypto.randomUUID()})});
      if(!result.result?.duplicate)updateStock(armed.id,action==='claim'?1:-1);
      recent.current.set(`${pending.number||pending.token}:${armed.id}`,Date.now());
      push(true,result.message);
      setPending(null);
    }catch(e){push(false,`${armed.name}: ${e.message}`);}
    finally{setBusy(false);}
  }

  async function checkValue(value){
    if(busyRef.current||pendingRef.current)return;
    const raw=String(value||'').trim();
    const number=coderedBadgeNumber(raw);
    if(number){
      inspectQr(number);
      return;
    }
    const token=tokenFromPaste(raw);
    if(!token)return setError('Enter a numbered QR badge or valid badge URL.');
    inspect(token);
  }
  function checkPaste(event){event.preventDefault();checkValue(paste);}

  const confirmLabel=action==='return'?'RETURN':'ISSUE';
  const blocked=pending?.status==='ready'?blockReason(pending.resource,action):'';
  const canConfirm=pending?.status==='ready'&&!blocked&&!busy;

  return <section className="fast-issue">
    {allowReturn&&<div className="fast-issue-tools" role="group" aria-label="Inventory action">
      <button type="button" aria-pressed={action==='claim'} className={action==='claim'?'':'secondary'} onClick={()=>setAction('claim')}>ISSUE</button>
      <button type="button" aria-pressed={action==='return'} className={action==='return'?'':'secondary'} onClick={()=>setAction('return')}>RETURN</button>
    </div>}
    {error&&<p className="error" role="alert">{error}</p>}
    {armed&&!pending&&<p className="notice" role="status">Reading for <strong>{armed.name}</strong> ({action==='claim'?'issue':'return'}). Scan the participant QR, then check the name.</p>}
    {pending&&<section className="fast-issue-check" aria-labelledby="fast-issue-check-name">
      {pending.status==='loading'&&<>
        <h2 id="fast-issue-check-name">Reading badge…</h2>
        <p>Looking up this participant.</p>
      </>}
      {pending.status==='error'&&<>
        <h2 id="fast-issue-check-name">Badge not ready</h2>
        <p className="error" role="alert">{pending.error}</p>
      </>}
      {pending.status==='ready'&&<>
        <h2 id="fast-issue-check-name">{pending.participant.name}</h2>
        <p className="fast-issue-check-meta">{pending.participant.participantId||'No ID'} · {pending.participant.teamId?`Team ${pending.participant.teamId}`:'No team'}</p>
        <p>{armed.name} · {pending.resource.claim_count}/{pending.resource.claim_limit} claimed{pending.resource.team_scoped?' · team item':''}</p>
        {blocked&&<p className="error" role="alert">{blocked}</p>}
      </>}
      <div className="fast-issue-check-actions">
        <button ref={issueRef} type="button" disabled={!canConfirm} onClick={confirm}>{busy?'WORKING…':confirmLabel}</button>
        <button ref={revokeRef} type="button" className="secondary" disabled={busy} onClick={revoke}>REVOKE</button>
      </div>
    </section>}
    {armed&&<><button type="button" onClick={()=>setCameraOn(value=>!value)}>{cameraOn?'STOP CAMERA':'SCAN QR'}</button>{cameraOn&&<VolunteerQrCamera onScan={checkValue} paused={busy||Boolean(pending)}/>}{!pending&&<form className="fast-issue-paste" onSubmit={checkPaste}>
      <label>QR number or URL
        <input value={paste} onChange={event=>setPaste(event.target.value)} autoComplete="off" spellCheck="false"/>
      </label>
      <button type="submit" disabled={busy||pending?.status==='loading'}>CHECK BADGE</button>
    </form>}</>}
    {resources===null?<p className="inv-status" aria-busy="true">Loading inventory…</p>:resources.length===0?<p className="empty inv-status">{empty}</p>:
      <div className="inv-grid">{resources.map(resource=><article className={`inv-tile${armed?.id===resource.id?' is-armed':''}`} key={resource.id}>
        <h2>{resource.name}</h2>
        <p className="inv-meta">{remaining(resource)} of {resource.total_quantity} left</p>
        <button type="button" aria-pressed={armed?.id===resource.id} aria-label={`${armed?.id===resource.id?'Stop scanning':'Scan QR for'} ${resource.name}`} onClick={()=>arm(resource)}>
          {armed?.id===resource.id?'STOP SCANNING':'SCAN QR'}
        </button>
      </article>)}</div>}
    {log.length>0&&<ul className="fast-issue-log" aria-live="polite">{log.map(item=><li key={item.id} className={item.ok?'notice':'error'}>{item.text}</li>)}</ul>}
  </section>;
}
