import {useEffect,useState} from 'react';
import {Navigate,useParams} from 'react-router-dom';
import {api} from '../api';
import {BackButton} from '../BackButton';
import {CategoryHub,DayHub,dayItems,dayTitle,foodGroup,sectionGroup} from '../InventoryHub';
import {sectionTitle} from '../resourceGroups';
import {FastIssue} from './FastIssue';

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
  const {resources,setResources,error}=useResources();
  const items=resources?dayItems(resources,day):null;
  return <Shell title={dayTitle(day)} backTo="/volunteer/inventory/food">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>Tap READ TAG on a meal, hold a badge, then check the name before you issue.</p>
    {items===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<FastIssue resources={items||[]} onResources={updater=>setResources(current=>updater(current||[]))} empty="No meals for this day."/>}
  </Shell>;
}

export function VolunteerInventorySection(){
  const {section}=useParams();
  const {resources,setResources,error}=useResources();
  const group=resources?sectionGroup(resources,section):null;
  if(section==='food')return <Navigate to="/volunteer/inventory/food" replace/>;
  return <Shell title={group?.title||sectionTitle(section)} backTo="/">
    {error&&<p className="error" role="alert">{error}</p>}
    <p>{section==='accommodation'?'Issue a bag, or return one. Choose the action, tap READ TAG, then check the name.':'Tap READ TAG, hold a badge, then check the name before you issue.'}</p>
    {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:<FastIssue allowReturn={section==='accommodation'} resources={group?.items||[]} onResources={updater=>setResources(current=>updater(current||[]))} empty="No items in this section."/>}
  </Shell>;
}
