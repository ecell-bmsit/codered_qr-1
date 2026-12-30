import {FastIssue,venturexDesk} from './FastIssue';
import {remaining} from '../resourceGroups';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {useInventory} from '../useInventory';
import {useAuth} from '../auth';
import {preloadVolunteerQrCamera} from './VolunteerQrCamera';

export function VenturexVolunteer(){
  const {logout}=useAuth();
  const {resources,refresh,error}=useInventory('/api/venturex/resources');
  const [resourceId,setResourceId]=useState(null);
  const resource=resources?.find(item=>item.id===resourceId);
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
  return <main className="shell volunteer-shell"><header><div><h1>VentureX volunteer desk</h1><p>Choose a resource, scan a participant QR or volunteer card, then confirm.</p></div><button type="button" className="secondary" onClick={logout}>Log out</button></header>
    {message&&<p role="status" className="notice">{message}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    {resources===null&&!message&&!error&&<p role="status">Loading resources…</p>}
    {resources?.length===0&&<p>No resources are available yet. Ask an administrator to add one.</p>}
    {!resource&&<><nav className="volunteer-nav" aria-label="Volunteer tools"><Link to="/venturex/resources">Resource tracking</Link></nav>
      <div className="inv-grid">{resources?.map(item=><article className="inv-tile" key={item.id}><h2>{item.name}</h2><p>{remaining(item)} of {item.total_quantity} left</p><button onClick={()=>{setResourceId(item.id);setMessage('');}}>OPEN SCANNER</button></article>)}</div>
      <section className="panel"><h2>Help queue</h2>{help.filter(item=>item.status==='pending').map(item=><article className="staff-row" key={item.id}><span>{item.description}</span><button onClick={async()=>{try{await api(`/api/venturex/help/${item.id}/resolve`,{method:'PATCH'});setHelp(current=>current.map(row=>row.id===item.id?{...row,status:'resolved'}:row));}catch(error){setMessage(error.message);}}}>Resolve</button></article>)}</section>
      <section className="panel"><h2>Challenge proofs</h2>{pending.length?pending.map(item=><article className="staff-row" key={item.id}><span>{item.proof_text}</span><button disabled={busy} onClick={()=>review(item.id,'approved')}>Approve</button><button disabled={busy} onClick={()=>review(item.id,'rejected')}>Reject</button></article>):<p>No pending VentureX proofs.</p>}</section></>}
    {resource&&<><button type="button" className="secondary" onClick={()=>setResourceId(null)}>Change resource</button>
      <FastIssue key={resource.id} fixed resources={[resource]} refresh={refresh} desk={venturexDesk}/></>}
  </main>;
}
