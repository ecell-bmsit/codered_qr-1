import {useEffect,useRef,useState} from 'react';
import {api} from '../api';

const TOKEN_IN_URL=/\/nfc\/t\/([A-Za-z0-9_-]{32})\/?$/;
function tokenFrom(message){
  for(const record of message?.records||[]){
    if(record.recordType!=='url'&&record.recordType!=='absolute-url')continue;
    const match=new TextDecoder(record.encoding||'utf-8').decode(record.data).match(TOKEN_IN_URL);
    if(match)return match[1];
  }
  return null;
}

export function FastIssue(){
  const [resources,setResources]=useState(null);
  const [armed,setArmed]=useState(null);
  const [action,setAction]=useState('claim');
  const [log,setLog]=useState([]);
  const [error,setError]=useState('');
  const reader=useRef(null);
  const handler=useRef(()=>{});
  const recent=useRef(new Map());
  const audio=useRef(null);

  useEffect(()=>{api('/api/operations/resources').then(r=>setResources(r.resources)).catch(e=>setError(e.message));},[]);
  useEffect(()=>()=>reader.current?.abort.abort(),[]);

  function beep(ok){
    navigator.vibrate?.(ok?100:[80,60,80]);
    const ctx=audio.current;if(!ctx)return;
    const osc=ctx.createOscillator();const gain=ctx.createGain();
    osc.frequency.value=ok?880:220;gain.gain.value=0.15;
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+(ok?0.12:0.3));
  }
  const push=(ok,text)=>{beep(ok);setLog(current=>[{id:crypto.randomUUID(),ok,text},...current].slice(0,8));};

  handler.current=async(event)=>{
    if(!armed)return;
    const token=tokenFrom(event.message);
    if(!token)return push(false,'Not a CodeRed badge.');
    const key=`${token}:${armed.id}:${action}`;
    if(Date.now()-(recent.current.get(key)||0)<3000)return;
    recent.current.set(key,Date.now());
    try{
      const result=await api('/api/nfc/volunteer-action',{method:'POST',body:JSON.stringify({token,resourceId:armed.id,action,requestId:crypto.randomUUID()})});
      if(!result.result?.duplicate){
        const delta=action==='claim'?1:-1;
        setResources(list=>list.map(r=>r.id===armed.id?{...r,distributed_quantity:r.distributed_quantity+delta}:r));
      }
      push(true,result.message);
    }catch(e){push(false,`${armed.name}: ${e.message}`);}
  };

  async function arm(resource){
    setError('');
    try{audio.current||=new AudioContext();}catch{}
    if(!('NDEFReader' in window))return setError('NFC reading needs Chrome on an Android phone with NFC switched on.');
    if(!reader.current){
      try{
        const ndef=new window.NDEFReader();const abort=new AbortController();
        await ndef.scan({signal:abort.signal});
        ndef.onreading=event=>handler.current(event);
        ndef.onreadingerror=()=>push(false,'Could not read that tag. Hold it flat against the phone.');
        reader.current={ndef,abort};
      }catch(e){return setError(e.name==='NotAllowedError'?'NFC permission was denied. Allow NFC for this site in Chrome settings.':`NFC could not start: ${e.message}`);}
    }
    setArmed(current=>current?.id===resource.id?null:resource);
  }

  return <section className="panel" style={{gridColumn:'1 / -1'}}>
    <h2>Fast issue</h2>
    <p className="muted">Tap READ TAG on an item, then tap badges one after another. Each tap is recorded instantly.</p>
    <div role="group" aria-label="Action" style={{display:'flex',gap:'.5rem',marginBottom:'1rem'}}>
      <button type="button" aria-pressed={action==='claim'} className={action==='claim'?'':'secondary'} onClick={()=>setAction('claim')}>ISSUE</button>
      <button type="button" aria-pressed={action==='return'} className={action==='return'?'':'secondary'} onClick={()=>setAction('return')}>RETURN</button>
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
    {armed&&<p className="notice" role="status">Reading for <strong>{armed.name}</strong> ({action==='claim'?'issue':'return'}). Hold a badge to the phone.</p>}
    {resources===null?<p aria-busy="true">Loading inventory…</p>:resources.length===0?<p className="empty">No inventory items yet.</p>:
      <div className="review-list">{resources.map(r=><article className="panel staff-row" key={r.id}>
        <div><strong>{r.name}</strong><small>{Math.max(0,r.total_quantity-r.distributed_quantity)} of {r.total_quantity} left</small></div>
        <button type="button" onClick={()=>arm(r)}>{armed?.id===r.id?'STOP':'READ TAG'}</button>
      </article>)}</div>}
    {log.length>0&&<ul aria-live="polite" style={{listStyle:'none',padding:0,marginTop:'1rem'}}>{log.map(item=><li key={item.id} className={item.ok?'notice':'error'}>{item.text}</li>)}</ul>}
  </section>;
}
