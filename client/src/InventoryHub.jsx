import {Link} from 'react-router-dom';
import {groupResources,remaining} from './resourceGroups';

export function CategoryHub({resources,loading,empty,hrefFor}){
  if(loading)return <p className="inv-status" aria-busy="true">Loading inventory…</p>;
  const groups=groupResources(resources);
  if(!groups.length)return <p className="empty inv-status">{empty}</p>;
  return <div className="inv-hub">
    {groups.map(section=>{
      const left=section.items.reduce((sum,item)=>sum+remaining(item),0);
      return <Link className="inv-hub-btn" to={hrefFor(section)} key={section.key}>
        <strong>{section.title}</strong>
        <span>{section.items.length} item{section.items.length===1?'':'s'} · {left} left</span>
      </Link>;
    })}
  </div>;
}

export function DayHub({days,hrefFor}){
  if(!days?.length)return <p className="empty inv-status">No food days in inventory yet.</p>;
  return <div className="inv-hub">
    {days.map(day=>{
      const left=day.items.reduce((sum,item)=>sum+remaining(item),0);
      const slug=day.day==null?'other':String(day.day);
      return <Link className="inv-hub-btn" to={hrefFor(slug)} key={day.title}>
        <strong>{day.title}</strong>
        <span>{day.items.map(item=>item.meal||item.name).join(', ')} · {left} left</span>
      </Link>;
    })}
  </div>;
}

export function foodGroup(resources){
  return groupResources(resources).find(section=>section.key==='food')||null;
}

export function sectionGroup(resources,key){
  return groupResources(resources).find(section=>section.key===key)||null;
}

export function dayItems(resources,dayParam){
  const food=foodGroup(resources);
  if(!food)return [];
  if(dayParam==='other')return food.days?.find(day=>day.day==null)?.items||[];
  const day=Number(dayParam);
  return food.days?.find(item=>item.day===day)?.items||[];
}

export function dayTitle(dayParam){
  return dayParam==='other'?'Other meals':`Day ${dayParam}`;
}
