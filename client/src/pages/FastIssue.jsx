import {BadgeReview} from './BadgeReview';
import {VolunteerQrCamera} from './VolunteerQrCamera';
import {useEffect,useRef,useState} from 'react';
import {api} from '../api';
import {useInventoryAction} from '../useInventory';
import {coderedBadgeNumber} from '../printedQr';
import {remaining} from '../resourceGroups';

function heldCount(resource){
  if(resource.team_scoped)return resource.active_quantity??resource.claim_count;
  return resource.claim_count;
}
function blockReason(resource,action){
  if(!resource)return '';
  if(action==='return')return resource.can_return?'':'No active claim to return.';
  if(resource.distributed_quantity>=resource.total_quantity)return 'This item is out of stock.';
  const used=heldCount(resource);
  if(used>=resource.claim_limit)return resource.team_scoped?'This team already has a sleeping bag.':`Claim limit reached (${used}/${resource.claim_limit}).`;
  if(resource.team_scoped)return '';
  return resource.can_issue?'':'Cannot issue this item.';
}

export function FastIssue({resources,refresh,empty='No items on this page.',allowReturn=false,fixed=false}){
  const {submit,discard}=useInventoryAction();
  const [armedId,setArmedId]=useState(fixed?resources[0].id:null);
  const armed=resources.find(item=>item.id===armedId);
  const [action,setAction]=useState('claim');
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [paste,setPaste]=useState('');
  const [cameraOn,setCameraOn]=useState(fixed);
  const [log,setLog]=useState([]);
  const [error,setError]=useState('');
  const recent=useRef(new Map());
  const lookupSeq=useRef(0);
  const audio=useRef(null);
  const input=useRef(null);
  useEffect(()=>{
    if(armedId&&!pending&&!cameraOn)input.current?.focus();
  },[armedId,pending,cameraOn]);

  function beep(ok){
    navigator.vibrate?.(ok?100:[80,60,80]);
    const ctx=audio.current;if(!ctx)return;
    const osc=ctx.createOscillator();const gain=ctx.createGain();
    osc.frequency.value=ok?880:220;gain.gain.value=0.15;
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+(ok?0.12:0.3));
  }
  const push=(ok,text)=>{beep(ok);setLog(current=>[{id:crypto.randomUUID(),ok,text},...current].slice(0,8));};

  async function inspectQr(number){
    const current=armed;
    if(!current||busy||pending)return;
    const key=`${number}:${current.id}`;
    if(Date.now()-(recent.current.get(key)||0)<2500){setError('Already processed. Scan the next badge.');return;}
    const seq=++lookupSeq.current;
    setError('');
    setPaste('');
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
      setArmedId(null);
      return;
    }
    lookupSeq.current+=1;
    setPending(null);
    setLog([]);
    setArmedId(resource.id);
    setCameraOn(true);
  }

  function revoke(){
    discard();
    lookupSeq.current+=1;
    if(pending?.status==='ready')setLog(current=>[{id:crypto.randomUUID(),ok:true,text:'Scan revoked. Ready for the next badge.'},...current].slice(0,8));
    setPending(null);
    setError('');
  }

  async function confirm(){
    if(!armed||!pending||pending.status!=='ready'||busy)return;
    const blocked=blockReason(pending.resource,action);
    if(blocked)return;
    setBusy(true);
    setError('');
    try{
      const result=await submit(`/api/qr/${encodeURIComponent(pending.number)}/action`,{resourceId:armed.id,action});
      recent.current.set(`${pending.number}:${armed.id}`,Date.now());
      push(true,result.message);
      setPending(null);
    }catch(e){setError(e.message);push(false,`${armed.name}: ${e.message}`);}
    finally{setBusy(false);refresh();}
  }

  async function checkValue(value){
    if(busy||pending)return;
    const raw=String(value||'').trim();
    const number=coderedBadgeNumber(raw);
    if(number){
      inspectQr(number);
      return;
    }
    setError('Enter a CodeRed QR badge number or URL.');
  }
  function checkPaste(event){event.preventDefault();checkValue(paste);}

  const blocked=pending?.status==='ready'?blockReason(pending.resource,action):'';
  return <section className="fast-issue">
    {allowReturn&&<div className="fast-issue-tools" role="group" aria-label="Inventory action">
      <button type="button" disabled={!!pending} aria-pressed={action==='claim'} className={action==='claim'?'':'secondary'} onClick={()=>setAction('claim')}>ISSUE</button>
      <button type="button" disabled={!!pending} aria-pressed={action==='return'} className={action==='return'?'':'secondary'} onClick={()=>setAction('return')}>RETURN</button>
    </div>}
    {!pending&&error&&<p className="error" role="alert">{error}</p>}
    {armed&&<>
      <div role="status">
        <strong>{action==='claim'?'Issue':'Return'} · {armed.name} · {remaining(armed)} left</strong>
        {pending?.status==='loading'?<p>Checking badge…</p>:!pending&&log[0]&&<p className={log[0].ok?'notice':'error'}>{log[0].text}</p>}
      </div>
      {pending?.status==='error'&&<div role="alert"><p className="error">{pending.error}</p><button onClick={revoke}>Scan again</button></div>}
      {pending?.status==='ready'&&<BadgeReview {...pending} busy={busy} blocked={blocked} error={error}
        onAccept={action==='claim'?confirm:null} onReturn={action==='return'?confirm:null} onRevoke={revoke}/>}
      <button type="button" disabled={!!pending} onClick={()=>setCameraOn(value=>!value)}>{cameraOn?'STOP CAMERA':'SCAN QR'}</button>
      {cameraOn&&<VolunteerQrCamera onScan={checkValue} paused={busy||Boolean(pending)}/>}
      {!pending&&<form className="fast-issue-paste" onSubmit={checkPaste}>
      <label>QR number or URL
        <input ref={input} value={paste} onChange={event=>setPaste(event.target.value)} autoComplete="off" spellCheck="false"/>
      </label>
      <button type="submit" disabled={busy||pending?.status==='loading'}>CHECK BADGE</button>
    </form>}</>}
    {!fixed&&(resources.length===0?<p className="empty inv-status">{empty}</p>:
      <div className="inv-grid">{resources.map(resource=><article className={`inv-tile${armed?.id===resource.id?' is-armed':''}`} key={resource.id}>
        <h2>{resource.name}</h2>
        <p className="inv-meta">{remaining(resource)} of {resource.total_quantity} left</p>
        <button type="button" disabled={!!pending} aria-pressed={armed?.id===resource.id} aria-label={`${armed?.id===resource.id?'Stop scanning':'Scan QR for'} ${resource.name}`} onClick={()=>arm(resource)}>
          {armed?.id===resource.id?'STOP SCANNING':'SCAN QR'}
        </button>
      </article>)}</div>)}
    {log.length>1&&<ul className="fast-issue-log" aria-live="polite">{log.slice(1).map(item=><li key={item.id} className={item.ok?'notice':'error'}>{item.text}</li>)}</ul>}
  </section>;
}
