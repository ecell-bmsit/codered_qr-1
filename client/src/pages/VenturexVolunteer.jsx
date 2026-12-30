import {BadgeReview} from './BadgeReview';
import {useEffect,useState} from 'react';
import {api} from '../api';
import {useInventory,useInventoryAction} from '../useInventory';
import {useAuth} from '../auth';
import {venturexBadgeNumber,volunteerCardCode} from '../printedQr';
import {preloadVolunteerQrCamera,VolunteerQrCamera} from './VolunteerQrCamera';

export function VenturexVolunteer(){
  const {logout}=useAuth();
  const {resources,refresh,error}=useInventory('/api/venturex/resources');
  const {submit,discard}=useInventoryAction();
  const [resource,setResource]=useState(null);
  const [scan,setScan]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [help,setHelp]=useState([]);
  const [pending,setPending]=useState([]);
  useEffect(()=>{preloadVolunteerQrCamera();api('/api/venturex/help').then(body=>setHelp(body.helpRequests)).catch(()=>{});api('/api/venturex/challenges').then(body=>setPending(body.pending||[])).catch(()=>{});},[]);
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
      const card=code?null:volunteerCardCode(value);
      if(!code&&!card)throw new Error('Scan a VentureX participant QR or a volunteer card.');
      const checked=await api(card?`/api/venturex/volunteer-cards/${card}/check?resourceId=${resource.id}`:`/api/venturex/resources/${resource.id}/check?badgeId=${code}`);
      setScan(checked);
    }catch(error){setMessage(error.message);}finally{setBusy(false);}
  }
  async function act(action){
    if(!scan||busy)return;
    setBusy(true);setMessage('');
    try{
      const result=scan.cardId
        ?await submit(`/api/venturex/volunteer-cards/${scan.cardId}/action`,{resourceId:resource.id,action})
        :await submit(`/api/venturex/resources/${resource.id}/action`,{badgeId:scan.badgeId,action});
      setMessage(result.message);
      setScan(null);
    }catch(error){setMessage(error.message);}finally{setBusy(false);refresh();}
  }
  return <main className="shell volunteer-shell"><header><div><h1>VentureX volunteer desk</h1><p>Choose a resource, scan a participant QR or volunteer card, then confirm.</p></div><button type="button" className="secondary" onClick={logout}>Log out</button></header>
    {message&&!scan&&<p role="status" className="notice">{message}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    {resources===null&&!message&&!error&&<p role="status">Loading resources…</p>}
    {resources?.length===0&&<p>No resources are available yet. Ask an administrator to add one.</p>}
    {!resource&&<><div className="inv-grid">{resources?.map(item=><article className="inv-tile" key={item.id}><h2>{item.name}</h2><p>{Math.max(0,item.total_quantity-item.distributed_quantity)} left</p><button onClick={()=>{setResource(item);setScan(null);setMessage('');}}>OPEN SCANNER</button></article>)}</div>
      <section className="panel"><h2>Help queue</h2>{help.filter(item=>item.status==='pending').map(item=><article className="staff-row" key={item.id}><span>{item.description}</span><button onClick={async()=>{try{await api(`/api/venturex/help/${item.id}/resolve`,{method:'PATCH'});setHelp(current=>current.map(row=>row.id===item.id?{...row,status:'resolved'}:row));}catch(error){setMessage(error.message);}}}>Resolve</button></article>)}</section>
      <section className="panel"><h2>Challenge proofs</h2>{pending.length?pending.map(item=><article className="staff-row" key={item.id}><span>{item.proof_text}</span><button disabled={busy} onClick={()=>review(item.id,'approved')}>Approve</button><button disabled={busy} onClick={()=>review(item.id,'rejected')}>Reject</button></article>):<p>No pending VentureX proofs.</p>}</section></>}
    {resource&&<><button className="secondary" disabled={busy} onClick={()=>{setResource(null);setScan(null);}}>Change resource</button><h2>{resource.name}</h2><VolunteerQrCamera onScan={inspect} paused={busy||Boolean(scan)}/>
      {busy&&!scan&&<p role="status">Checking badge…</p>}
      {scan&&<BadgeReview participant={scan.participant} number={scan.badgeId||scan.cardId} kind={scan.kind} resource={scan.resource}
        busy={busy} error={message} blocked={!scan.resource.can_issue?'Cannot issue. Check stock and claim limit.':''}
        onAccept={()=>act('claim')} onReturn={scan.resource.can_return?()=>act('return'):null}
        onRevoke={()=>{discard();setScan(null);setMessage('');}}/>}
    </>}
  </main>;
}
