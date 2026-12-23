import {useEffect,useState} from 'react';
import {api} from '../api';
import {useAuth} from '../auth';
import {venturexBadgeNumber} from '../printedQr';
import {VolunteerQrCamera} from './VolunteerQrCamera';

export function VenturexVolunteer(){
  const {logout}=useAuth();
  const [resources,setResources]=useState(null);
  const [resource,setResource]=useState(null);
  const [scan,setScan]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [help,setHelp]=useState([]);
  const [pending,setPending]=useState([]);
  useEffect(()=>{api('/api/venturex/resources').then(body=>setResources(body.resources)).catch(error=>setMessage(error.message));api('/api/venturex/help').then(body=>setHelp(body.helpRequests)).catch(()=>{});api('/api/venturex/challenges').then(body=>setPending(body.pending||[])).catch(()=>{});},[]);
  async function review(id,action){
    setBusy(true);setMessage('');
    try{await api('/api/venturex/challenges/action',{method:'POST',body:JSON.stringify({action,submission:id,note:action==='rejected'?'Needs more detail':''})});setPending(current=>current.filter(item=>item.id!==id));setMessage('Challenge review saved.');}
    catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  async function inspect(value){
    if(!resource||scan||busy)return;
    setBusy(true);setMessage('');
    try{
      const code=venturexBadgeNumber(value);
      if(!code)throw new Error('Scan a VentureX participant QR.');
      const checked=await api(`/api/venturex/resources/${resource.id}/check?badgeId=${code}`);
      setScan(checked);
    }catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  async function act(action){
    if(!scan||busy)return;
    setBusy(true);setMessage('');
    try{
      const result=await api(`/api/venturex/resources/${resource.id}/action`,{method:'POST',body:JSON.stringify({badgeId:scan.badgeId,action,requestId:crypto.randomUUID()})});
      setMessage(result.message);
      setScan(null);
      setResources(current=>current.map(item=>item.id===resource.id?{...item,distributed_quantity:item.distributed_quantity+(action==='claim'?1:-1)}:item));
    }catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  return <main className="shell volunteer-shell"><header><div><h1>VentureX volunteer desk</h1><p>Choose a resource, scan a QR, then confirm.</p></div><button type="button" className="secondary" onClick={logout}>Log out</button></header>
    {message&&<p role="status" className="notice">{message}</p>}
    {resources===null&&!message&&<p role="status">Loading resources…</p>}
    {resources?.length===0&&<p>No resources are available yet. Ask an administrator to add one.</p>}
    {!resource&&<><div className="inv-grid">{resources?.map(item=><article className="inv-tile" key={item.id}><h2>{item.name}</h2><p>{Math.max(0,item.total_quantity-item.distributed_quantity)} left</p><button onClick={()=>{setResource(item);setScan(null);setMessage('');}}>OPEN SCANNER</button></article>)}</div>
      <section className="panel"><h2>Help queue</h2>{help.filter(item=>item.status==='pending').map(item=><article className="staff-row" key={item.id}><span>{item.description}</span><button onClick={async()=>{try{await api(`/api/venturex/help/${item.id}/resolve`,{method:'PATCH'});setHelp(current=>current.map(row=>row.id===item.id?{...row,status:'resolved'}:row));}catch(error){setMessage(error.message);}}}>Resolve</button></article>)}</section>
      <section className="panel"><h2>Challenge proofs</h2>{pending.length?pending.map(item=><article className="staff-row" key={item.id}><span>{item.proof_text}</span><button disabled={busy} onClick={()=>review(item.id,'approved')}>Approve</button><button disabled={busy} onClick={()=>review(item.id,'rejected')}>Reject</button></article>):<p>No pending VentureX proofs.</p>}</section></>}
    {resource&&<><button className="secondary" onClick={()=>{setResource(null);setScan(null);}}>Change resource</button><h2>{resource.name}</h2><VolunteerQrCamera onScan={inspect} paused={busy||Boolean(scan)}/>
      {scan&&<section className="panel fast-issue-check"><h3>{scan.participant.name}</h3><p>QR ID {scan.badgeId}</p><p>{scan.participant.teamId||'No team'} · {scan.resource.claim_count}/{scan.resource.claim_limit} claimed</p>
        <div className="resource-actions"><button disabled={busy||!scan.resource.can_issue} onClick={()=>act('claim')}>ACCEPT / ISSUE</button>{scan.resource.can_return&&<button disabled={busy} onClick={()=>act('return')}>RETURN</button>}<button className="secondary" disabled={busy} onClick={()=>setScan(null)}>REJECT / SCAN AGAIN</button></div>
      </section>}
    </>}
  </main>;
}
