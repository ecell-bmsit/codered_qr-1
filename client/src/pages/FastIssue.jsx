import {BadgeReview} from './BadgeReview';
import {ExtraReview} from './ExtraReview';
import {preloadVolunteerQrCamera,VolunteerQrCamera} from './VolunteerQrCamera';
import {useEffect,useRef,useState} from 'react';
import {api} from '../api';
import {useInventoryAction} from '../useInventory';
import {coderedBadgeNumber,venturexBadgeNumber,volunteerCardCode} from '../printedQr';
import {remaining} from '../resourceGroups';

// Both events share this desk. Only the badge numbers and endpoints differ.
const encode=encodeURIComponent;
export const coderedDesk={
  readBadge:coderedBadgeNumber,
  check:(number,volunteer,resourceId)=>`${volunteer?'/api/volunteer/qr':'/api/qr'}/${encode(number)}/check?resourceId=${encode(resourceId)}`,
  action:(number,volunteer)=>`${volunteer?'/api/volunteer/qr':'/api/qr'}/${encode(number)}/action`,
  body:(number,resourceId,action)=>({resourceId,action}),
  extra:resourceId=>`/api/operations/resources/${resourceId}/extra`
};
export const venturexDesk={
  readBadge:venturexBadgeNumber,
  check:(number,volunteer,resourceId)=>volunteer
    ?`/api/venturex/volunteer-cards/${encode(number)}/check?resourceId=${encode(resourceId)}`
    :`/api/venturex/resources/${encode(resourceId)}/check?badgeId=${encode(number)}`,
  action:(number,volunteer,resourceId)=>volunteer
    ?`/api/venturex/volunteer-cards/${encode(number)}/action`
    :`/api/venturex/resources/${encode(resourceId)}/action`,
  body:(number,resourceId,action)=>({resourceId,badgeId:number,action}),
  extra:resourceId=>`/api/venturex/resources/${resourceId}/extra`
};

function heldCount(resource){
  if(resource.team_scoped)return resource.active_quantity??resource.claim_count;
  return resource.claim_count;
}
function blockReason(resource,action){
  if(!resource)return '';
  if(action==='return')return resource.can_return?'':'No active claim to return.';
  if(resource.blocked_reason)return resource.blocked_reason;
  if(resource.distributed_quantity>=resource.total_quantity)return 'This item is out of stock.';
  const used=heldCount(resource);
  if(used>=resource.claim_limit)return resource.team_scoped?'This team already has a sleeping bag.':`Claim limit reached (${used}/${resource.claim_limit}).`;
  if(resource.team_scoped)return '';
  return resource.can_issue?'':'Cannot issue this item.';
}

export function FastIssue({resources,refresh,empty='No items on this page.',allowReturn=false,fixed=false,desk=coderedDesk}){
  const {submit,discard}=useInventoryAction();
  const [armedId,setArmedId]=useState(fixed?resources[0].id:null);
  const armed=resources.find(item=>item.id===armedId);
  const [action,setAction]=useState('claim');
  const [pending,setPending]=useState(null);
  const [extraId,setExtraId]=useState(null);
  const extra=resources.find(item=>item.id===extraId);
  const [busy,setBusy]=useState(false);
  const [paste,setPaste]=useState('');
  const [cameraOn,setCameraOn]=useState(fixed);
  const [notice,setNotice]=useState(null);
  const [error,setError]=useState('');
  const recent=useRef(new Map());
  const lookupSeq=useRef(0);
  const audio=useRef(null);
  const input=useRef(null);
  useEffect(()=>{
    preloadVolunteerQrCamera();
  },[]);
  useEffect(()=>{
    if(armedId&&!pending&&!extraId&&!cameraOn)input.current?.focus();
  },[armedId,pending,extraId,cameraOn]);

  function beep(ok){
    navigator.vibrate?.(ok?100:[80,60,80]);
    const ctx=audio.current;if(!ctx)return;
    const osc=ctx.createOscillator();const gain=ctx.createGain();
    osc.frequency.value=ok?880:220;gain.gain.value=0.15;
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+(ok?0.12:0.3));
  }
  const push=(ok,text)=>{beep(ok);setNotice({ok,text});};

  async function inspectQr(number,volunteer=false){
    const current=armed?{...armed,volunteer}:null;
    if(!current||busy||pending||extraId)return;
    const key=`${number}:${current.id}`;
    if(Date.now()-(recent.current.get(key)||0)<2500){setError('Already processed. Scan the next badge.');return;}
    const seq=++lookupSeq.current;
    setError('');
    setPaste('');
    setPending({number,status:'loading'});
    try{
      const volunteer=Boolean(current.volunteer);
      const body=await api(desk.check(number,volunteer,current.id));
      if(seq!==lookupSeq.current)return;
      beep(true);
      setPending({number,status:'ready',kind:body.kind==='volunteer'||volunteer?'volunteer':'participant',participant:body.participant,resource:body.resource});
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
    setNotice(null);
    setArmedId(resource.id);
    setCameraOn(true);
  }

  function revoke(){
    discard();
    lookupSeq.current+=1;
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
      const path=desk.action(pending.number,Boolean(volunteerCardCode(pending.number)),armed.id);
      const result=await submit(path,desk.body(pending.number,armed.id,action));
      recent.current.set(`${pending.number}:${armed.id}`,Date.now());
      push(true,result.message);
      setPending(null);
    }catch(e){setError(e.message);push(false,`${armed.name}: ${e.message}`);}
    finally{setBusy(false);refresh();}
  }

  function openExtra(resource){
    setError('');
    setNotice(null);
    setExtraId(resource.id);
  }

  function cancelExtra(){
    discard();
    setExtraId(null);
    setError('');
  }

  async function confirmExtra(){
    if(!extra||busy)return;
    setBusy(true);
    setError('');
    try{
      const result=await submit(desk.extra(extra.id),{});
      push(true,result.message);
      setExtraId(null);
    }catch(e){beep(false);setError(e.message);}
    finally{setBusy(false);refresh();}
  }

  async function checkValue(value){
    if(busy||pending||extraId)return;
    const raw=String(value||'').trim();
    const number=desk.readBadge(raw);
    if(number){
      inspectQr(number);
      return;
    }
    const card=volunteerCardCode(raw);
    if(card){
      inspectQr(card,true);
      return;
    }
    setError('Scan a participant badge or volunteer card.');
  }
  function checkPaste(event){event.preventDefault();checkValue(paste);}

  const blocked=pending?.status==='ready'?blockReason(pending.resource,action):'';
  return <section className="fast-issue">
    {allowReturn&&<div className="fast-issue-tools" role="group" aria-label="Inventory action">
      <button type="button" disabled={!!pending} aria-pressed={action==='claim'} className={action==='claim'?'':'secondary'} onClick={()=>setAction('claim')}>ISSUE</button>
      <button type="button" disabled={!!pending} aria-pressed={action==='return'} className={action==='return'?'':'secondary'} onClick={()=>setAction('return')}>RETURN</button>
    </div>}
    {extra&&<ExtraReview resource={extra} busy={busy} error={error} onConfirm={confirmExtra} onCancel={cancelExtra}/>}
    {!armed&&notice&&<p role="status" className={notice.ok?'notice':'error'}>{notice.text}</p>}
    {!pending&&!extra&&error&&<p className="error" role="alert">{error}</p>}
    {armed&&<>
      <div role="status">
        <strong>{action==='claim'?'Issue':'Return'} · {armed.name} · {remaining(armed)} left</strong>
        {pending?.status==='loading'?<p>Checking badge…</p>:!pending&&notice&&<p className={notice.ok?'notice':'error'}>{notice.text}</p>}
      </div>
      {pending?.status==='error'&&<div role="alert"><p className="error">{pending.error}</p><button onClick={revoke}>Scan again</button></div>}
      {pending?.status==='ready'&&<BadgeReview {...pending} busy={busy} blocked={blocked} error={error}
        onAccept={action==='claim'?confirm:null} onReturn={action==='return'?confirm:null} onRevoke={revoke}/>}
      <button type="button" disabled={!!pending} onClick={()=>setCameraOn(value=>!value)}>{cameraOn?'STOP CAMERA':'SCAN QR'}</button>
      {cameraOn&&<VolunteerQrCamera onScan={checkValue} paused={busy||Boolean(pending||extra)}/>}
      {fixed&&<button type="button" className="secondary" disabled={busy||!!pending||remaining(armed)===0} aria-label={`Add one extra ${armed.name} for an unregistered person`} onClick={()=>openExtra(armed)}>+1</button>}
      {!pending&&<form className="fast-issue-paste" onSubmit={checkPaste}>
      <label>Participant or volunteer QR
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
        {action==='claim'&&<button type="button" className="secondary" disabled={busy||!!pending||remaining(resource)===0} aria-label={`Add one extra ${resource.name} for an unregistered person`} onClick={()=>openExtra(resource)}>+1</button>}
      </article>)}</div>)}
  </section>;
}
