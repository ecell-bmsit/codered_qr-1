import {groupResources} from './resourceGroups';

export function InventoryBoard({resources,query='',loading=false,empty='No inventory items yet.',headingLevel=2,idPrefix='inv',renderItem}){
  if(loading)return <p className="inv-status" aria-busy="true">Loading inventory…</p>;
  const groups=groupResources(resources,query);
  if(!groups.length)return <p className="empty inv-status">{empty}</p>;
  const SectionTag=`h${headingLevel}`;
  const DayTag=`h${Math.min(headingLevel+1,6)}`;
  const NestedItemTag=`h${Math.min(headingLevel+2,6)}`;
  const FlatItemTag=`h${Math.min(headingLevel+1,6)}`;
  return <div className="inv-board">
    {groups.map(section=>{
      const headingId=`${idPrefix}-${section.key}`;
      return <section className={`inv-section inv-${section.key}`} key={section.key} aria-labelledby={headingId}>
        <header className="inv-section-head">
          <SectionTag id={headingId}>{section.title}</SectionTag>
          <p>{section.hint}</p>
        </header>
        {section.days?section.days.map(day=><div className="inv-day" key={day.title}>
          <DayTag>{day.title}</DayTag>
          <div className="inv-grid">{day.items.map(item=>renderItem(item,section,NestedItemTag))}</div>
        </div>):<div className="inv-grid">{section.items.map(item=>renderItem(item,section,FlatItemTag))}</div>}
      </section>;
    })}
  </div>;
}
