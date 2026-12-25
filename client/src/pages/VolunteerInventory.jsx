import {useInventory} from '../useInventory';
import {Link,Navigate,useParams} from 'react-router-dom';
import {BackButton} from '../BackButton';
import {CategoryHub,DayHub,dayItems,dayTitle,foodGroup,sectionGroup} from '../InventoryHub';
import {sectionTitle} from '../resourceGroups';
import {FastIssue} from './FastIssue';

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
  const {resources,error}=useInventory();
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
  const {resources,error}=useInventory();
  const food=foodGroup(resources||[]);
  return <Shell title="Food" backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<DayHub days={food?.days} hrefFor={day=>`/volunteer/inventory/food/${day}`}/>}
  </Shell>;
}

export function VolunteerFoodDay(){
  const {day}=useParams();
  const {resources,error}=useInventory();
  const items=resources?dayItems(resources,day):null;
  return <Shell title={dayTitle(day)} backTo="/volunteer/inventory/food">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>Choose a meal to open its QR scanning page.</p>
    {items===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:!items?.length?<p>No meals for this day.</p>:<div className="inv-hub">{items.map(item=><Link className="inv-hub-btn" key={item.id} to={`/volunteer/inventory/food/${day}/${item.id}`}><strong>{item.name}</strong><span>{item.total_quantity-item.distributed_quantity} left</span></Link>)}</div>}
  </Shell>;
}

export function VolunteerMealScan(){
  const {day,resourceId}=useParams();
  const {resources,refresh,error:loadError}=useInventory();
  const resource=resources?.find(item=>item.id===resourceId&&dayItems(resources,day).some(meal=>meal.id===item.id));
  return <Shell title={resource?.name||'Meal QR scan'} backTo={`/volunteer/inventory/food/${day}`}>
    {loadError&&<p role="alert" className="error">{loadError}</p>}
    {resources&&!resource&&<p role="alert">Meal not found for this day.</p>}
    {resource&&<FastIssue key={resource.id} fixed resources={[resource]} refresh={refresh}/>}
  </Shell>;
}

export function VolunteerInventorySection(){
  const {section}=useParams();
  const {resources,refresh,error}=useInventory();
  const group=resources?sectionGroup(resources,section):null;
  if(section==='food')return <Navigate to="/volunteer/inventory/food" replace/>;
  return <Shell title={group?.title||sectionTitle(section)} backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>{section==='accommodation'?'One person from a team can hold a sleeping bag. After it is returned, another teammate can take it. Choose ISSUE or RETURN, then scan the QR.':'Choose an item, then scan the QR to issue it.'}</p>
    {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<FastIssue key={section} allowReturn={section==='accommodation'} resources={group?.items||[]} refresh={refresh} empty="No items in this section."/>}
  </Shell>;
}
