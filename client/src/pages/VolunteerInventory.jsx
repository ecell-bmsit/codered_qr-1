import {useEffect,useState} from 'react';
import {Link,Navigate,useParams} from 'react-router-dom';
import {api} from '../api';
import {BackButton} from '../BackButton';
import {CategoryHub,DayHub,dayItems,dayTitle,foodGroup,sectionGroup} from '../InventoryHub';
import {sectionTitle} from '../resourceGroups';
import {FastIssue} from './FastIssue';
import {VolunteerQrCamera} from './VolunteerQrCamera';

function useResources(){
  const [resources,setResources]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{api('/api/operations/resources').then(r=>setResources(r.resources)).catch(e=>setError(e.message));},[]);
  return {resources,setResources,error};
}

function Shell({title,backTo,children}){
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to={backTo}/>
      <div>
        <h1>{title}</h1>
      </div>
    </header>
    {children}
  </main>;
}

export function VolunteerInventoryHome(){
  const {resources,error}=useResources();
  return <Shell title="Inventory" backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>Choose a section. Food opens days, then that day’s meals.</p>
    <CategoryHub
      resources={resources}
      loading={resources===null&&!error}
      empty="No inventory items yet. An admin can add food, coffee, sleeping bags, and other resources."
      hrefFor={section=>section.key==='food'?'/volunteer/inventory/food':`/volunteer/inventory/${section.key}`}
    />
  </Shell>;
}

export function VolunteerFoodDays(){
  const {resources,error}=useResources();
  const food=foodGroup(resources||[]);
  return <Shell title="Food" backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<DayHub days={food?.days} hrefFor={day=>`/volunteer/inventory/food/${day}`}/>}
  </Shell>;
}

export function VolunteerFoodDay(){
  const {day}=useParams();
  const {resources,error}=useResources();
  const items=resources?dayItems(resources,day):null;
  return <Shell title={dayTitle(day)} backTo="/volunteer/inventory/food">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>Choose a meal to open its QR scanning page.</p>
    {items===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:!items?.length?<p>No meals for this day.</p>:<div className="inv-hub">{items.map(item=><Link className="inv-hub-btn" key={item.id} to={`/volunteer/inventory/food/${day}/${item.id}`}><strong>{item.name}</strong><span>{item.total_quantity-item.distributed_quantity} left</span></Link>)}</div>}
  </Shell>;
}

export function VolunteerMealScan(){
  const {day,resourceId}=useParams();
  const {resources,error:loadError}=useResources();
  const resource=resources?.find(item=>item.id===resourceId&&dayItems(resources,day).some(meal=>meal.id===item.id));
  const [scan,setScan]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function inspect(value){
    if(!resource||busy||scan)return;
    setBusy(true);setError('');
    try{
      const url=new URL(value,window.location.origin);
      const number=url.pathname.match(/^\/qr\/(\d{3})\/?$/)?.[1];
      if(!number||Number(number)<1||Number(number)>255)throw new Error('Scan a numbered CodeRed QR badge.');
      const badge=await api(`/api/qr/${number}`);
      if(badge.status!=='assigned')throw new Error('This badge is not assigned.');
      const token=badge.path?.match(/^\/volunteer\/nfc\/([A-Za-z0-9_-]{32})$/)?.[1];
      if(!token)throw new Error('Could not resolve this badge.');
      const checked=await api(`/api/nfc/tags/${token}/check?resourceId=${resource.id}`);
      setScan({number,token,participant:checked.participant,resource:checked.resource});
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function accept(){
    if(!scan||busy)return;
    setBusy(true);setError('');
    try{
      const result=await api('/api/nfc/volunteer-action',{method:'POST',body:JSON.stringify({token:scan.token,resourceId:resource.id,action:'claim',requestId:crypto.randomUUID()})});
      setScan(null);setError(result.message||'Meal issued. Ready for the next QR.');
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  return <Shell title={resource?.name||'Meal QR scan'} backTo={`/volunteer/inventory/food/${day}`}>
    {loadError&&<p role="alert" className="error">{loadError}</p>}
    {resources&&!resource&&<p role="alert">Meal not found for this day.</p>}
    {resource&&<>
      {error&&<p role="status" className="notice">{error}</p>}
      <VolunteerQrCamera onScan={inspect} paused={busy||Boolean(scan)}/>
      {scan&&<section className="panel fast-issue-check"><h2>{scan.participant.name}</h2><p>QR {scan.number}</p><p>{resource.name}</p>
        {!scan.resource.can_issue&&<p role="alert" className="error">This meal cannot be issued again or is out of stock.</p>}
        <div className="resource-actions"><button disabled={busy||!scan.resource.can_issue} onClick={accept}>ACCEPT</button><button className="secondary" disabled={busy} onClick={()=>setScan(null)}>REJECT / SCAN AGAIN</button></div>
      </section>}
    </>}
  </Shell>;
}

export function VolunteerInventorySection(){
  const {section}=useParams();
  const {resources,setResources,error}=useResources();
  const group=resources?sectionGroup(resources,section):null;
  if(section==='food')return <Navigate to="/volunteer/inventory/food" replace/>;
  return <Shell title={group?.title||sectionTitle(section)} backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>{section==='accommodation'?'Issue a bag, or return one. Choose the action, scan the QR, then check the name.':'Choose an item, scan the QR, then check the name before issuing.'}</p>
    {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<FastIssue allowReturn={section==='accommodation'} resources={group?.items||[]} onResources={updater=>setResources(current=>updater(current||[]))} empty="No items in this section."/>}
  </Shell>;
}
