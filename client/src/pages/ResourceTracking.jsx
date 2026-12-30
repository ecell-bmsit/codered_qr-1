import {useEffect,useMemo,useRef,useState} from 'react';
import {api} from '../api';
import {BackButton} from '../BackButton';
import {dayItems,dayTitle,foodGroup,sectionGroup} from '../InventoryHub';
import {groupResources,remaining,sectionTitle} from '../resourceGroups';

const csvCell=value=>`"${String(value??'').replaceAll('"','""')}"`;

function formatWhen(value){
  if(!value)return '—';
  return new Date(value).toLocaleString(undefined,{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
}

function ago(value){
  if(!value)return '';
  const seconds=Math.max(0,Math.round((Date.now()-new Date(value).getTime())/1000));
  if(seconds<45)return 'just now';
  const minutes=Math.round(seconds/60);
  if(minutes<60)return `${minutes} min ago`;
  const hours=Math.round(minutes/60);
  if(hours<36)return `${hours} hr ago`;
  return `${Math.round(hours/24)} d ago`;
}

function heldFor(from,to=Date.now()){
  if(!from)return '';
  const minutes=Math.max(0,Math.round((new Date(to).getTime()-new Date(from).getTime())/60000));
  if(minutes<60)return `${minutes} min`;
  const hours=Math.floor(minutes/60);
  const rest=minutes%60;
  if(hours<36)return rest?`${hours} hr ${rest} min`:`${hours} hr`;
  const days=Math.floor(hours/24);
  return `${days} d ${hours%24} hr`;
}

function place(participant){
  return [participant.hall,participant.seat_number].filter(Boolean).join(' · ');
}

function haystack(item){
  const p=item.participant||{};
  return `${p.name} ${p.email} ${p.participant_id} ${p.team_id||''} ${p.hall||''} ${p.seat_number||''} ${p.college||''} ${p.mobile||''} ${p.track||''}`.toLowerCase();
}

function volunteerHaystack(item){
  return `${item.name||''} ${item.cardCode||''} ${item.volunteerId||''} volunteer`.toLowerCase();
}

function volunteerKey({volunteerId,cardCode}){
  return `volunteer:${volunteerId||cardCode}`;
}

function DeskBack({onClick,to}){
  if(onClick)return <button type="button" className="back-btn" onClick={onClick}>BACK</button>;
  return <BackButton to={to}/>;
}

export function ResourceTracking({apiRoot='/api/operations/resources',homePath='/'}){
  const [resources,setResources]=useState(null);
  const [section,setSection]=useState('');
  const [day,setDay]=useState('');
  const [selected,setSelected]=useState('');
  const [historyOpen,setHistoryOpen]=useState(false);
  const [personId,setPersonId]=useState('');
  const [data,setData]=useState(null);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState('all');
  const [audience,setAudience]=useState('all');
  const [error,setError]=useState('');
  const headingRef=useRef(null);
  const viewRef=useRef({section:'',day:'',selected:'',historyOpen:false,personId:''});

  useEffect(()=>{
    let active=true;
    const load=()=>api(apiRoot).then(result=>{if(active)setResources(result.resources);}).catch(cause=>{if(active)setError(cause.message);});
    load();
    const timer=setInterval(load,15000);
    return()=>{active=false;clearInterval(timer);};
  },[]);

  useEffect(()=>{
    if(!selected){setData(null);return;}
    let active=true;
    const load=()=>api(`${apiRoot}/${selected}/activity`).then(result=>{
      if(!active)return;
      setData(result);
      setError('');
    }).catch(cause=>{if(active)setError(cause.message);});
    load();
    const timer=setInterval(load,15000);
    return()=>{active=false;clearInterval(timer);};
  },[selected,apiRoot]);

  useEffect(()=>{
    const last=viewRef.current;
    viewRef.current={section,day,selected,historyOpen,personId};
    if(last.section===section&&last.day===day&&last.selected===selected&&last.historyOpen===historyOpen&&last.personId===personId)return;
    headingRef.current?.focus();
  },[section,day,selected,historyOpen,personId]);

  const groups=useMemo(()=>groupResources(resources||[]),[resources]);
  const food=useMemo(()=>foodGroup(resources||[]),[resources]);
  const sectionItems=useMemo(()=>section==='food'?(day?dayItems(resources||[],day):[]):(sectionGroup(resources||[],section)?.items||[]),[resources,section,day]);
  const selectedResource=resources?.find(item=>item.id===selected)||data?.resource||null;
  const selectedPerson=data?.participants?.find(item=>item.participant.id===personId)||null;
  const selectedVolunteer=personId.startsWith('volunteer:')?data?.volunteers?.find(item=>volunteerKey(item)===personId)||null:null;

  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return (data?.participants||[]).filter(item=>{
      if(audience==='volunteers')return false;
      if(filter==='out'&&!item.outstanding)return false;
      if(filter==='clear'&&item.outstanding)return false;
      return !needle||haystack(item).includes(needle);
    });
  },[data,query,filter,audience]);

  const shownVolunteers=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return (data?.volunteers||[]).filter(item=>{
      if(audience==='participants')return false;
      if(filter==='out'&&!item.outstanding)return false;
      if(filter==='clear'&&item.outstanding)return false;
      return !needle||volunteerHaystack(item).includes(needle);
    });
  },[data,query,filter,audience]);

  function choose(id){
    setSelected(id);
    setHistoryOpen(false);
    setPersonId('');
    setQuery('');
    setFilter('all');
    setAudience('all');
    setError('');
    setData(null);
  }

  function openSection(key){
    setSection(key);
    setDay('');
    choose('');
  }

  function openDay(nextDay){
    setDay(nextDay);
    choose('');
  }

  function openHistory(){
    setHistoryOpen(true);
    setPersonId('');
    setQuery('');
    setFilter('all');
    setAudience('all');
  }

  function goBack(){
    if(personId){setPersonId('');return;}
    if(historyOpen){setHistoryOpen(false);return;}
    if(selected){choose('');return;}
    if(day){setDay('');return;}
    if(section)setSection('');
  }

  const extras=data?.stats.extras||0;

  function exportCsv(){
    if(!data)return;
    const rows=[
      ['Group','Name','Email','Participant ID','Team','Hall','Seat','College','Mobile','Track','Issued','Returned','Outstanding','Issued at','Issued by','Returned at','Returned by','Last activity','Last volunteer'],
      ...shown.map(item=>[
        'Participant',item.participant.name,item.participant.email,item.participant.participant_id,item.participant.team_id,
        item.participant.hall,item.participant.seat_number,item.participant.college,item.participant.mobile,item.participant.track,
        item.claims,item.returns,item.outstanding,item.issuedAt,item.issuedBy,item.returnedAt,item.returnedBy,item.lastActivity,item.lastVolunteer
      ]),
      ...shownVolunteers.map(item=>[
        'Volunteer',item.name,'',item.volunteerId||item.cardCode,'','','','','','',
        item.claims,item.returns,item.outstanding,item.issuedAt,item.issuedBy,item.returnedAt,item.returnedBy,item.lastActivity,item.issuedBy
      ]),
      ['Extras (+1)','Unregistered people','','','','','','','','',extras]
    ];
    const blob=new Blob([rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const href=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=href;
    link.download=`${data.resource.name.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}-activity.csv`;
    link.click();
    URL.revokeObjectURL(href);
  }

  const drilled=Boolean(section||selected);
  const title=personId?(selectedVolunteer?.name||selectedPerson?.participant.name||'Issue details'):historyOpen?'Issue history':selected?(selectedResource?.name||'Selected resource'):day?dayTitle(day):section?sectionTitle(section):'Resource tracking';
  const intro=!section
    ?'Choose a section. Food opens days, then that day’s meals.'
    :personId
      ?`${selectedResource?.name||'This item'} · issue details`
      :historyOpen
        ?`${selectedResource?.name||'This item'} · people who received it`
        :selected
          ?'Open issue history to see who received this item.'
          :section==='food'&&!day
            ?'Choose a day, then a meal.'
            :'Choose an item, then open issue history.';

  return <main className="shell volunteer-shell tracking-desk">
    <header>
      <DeskBack onClick={drilled?goBack:undefined} to={homePath}/>
      <div>
        <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
        <p>{intro}</p>
      </div>
    </header>
    {error&&<p className="error" role="alert">{error}</p>}

    {!section&&<>
      {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:null}
      {resources?.length===0&&<section className="panel empty"><h2>No resources yet</h2><p>An admin can add food, coffee, sleeping bags, and other items first.</p></section>}
      {groups.length>0&&<div className="inv-hub">
        {groups.map(item=>{
          const left=item.items.reduce((sum,resource)=>sum+remaining(resource),0);
          return <button type="button" className="inv-hub-btn" key={item.key} onClick={()=>openSection(item.key)}>
            <strong>{item.title}</strong>
            <span>{item.items.length} item{item.items.length===1?'':'s'} · {left} left</span>
          </button>;
        })}
      </div>}
    </>}

    {section==='food'&&!day&&!selected&&<>
      {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:null}
      {!food?.days?.length?<p className="empty inv-status">No food days in inventory yet.</p>
        :<div className="inv-hub">{food.days.map(item=>{
          const left=item.items.reduce((sum,resource)=>sum+remaining(resource),0);
          const slug=item.day==null?'other':String(item.day);
          return <button type="button" className="inv-hub-btn" key={item.title} onClick={()=>openDay(slug)}>
            <strong>{item.title}</strong>
            <span>{item.items.map(resource=>resource.meal||resource.name).join(', ')} · {left} left</span>
          </button>;
        })}</div>}
    </>}

    {section&&(section!=='food'||day)&&!selected&&<>
      {resources===null&&!error?<p className="inv-status" aria-busy="true">Loading inventory…</p>:null}
      {!sectionItems.length?<p className="empty inv-status">{section==='food'?'No meals for this day.':'No items in this section.'}</p>
        :<div className="inv-grid">{sectionItems.map(item=><button type="button" className="inv-tile tracking-pick" key={item.id} onClick={()=>choose(item.id)}>
          <h3>{item.name}</h3>
          <p className="inv-meta">{remaining(item)} of {item.total_quantity} left</p>
          <p className="inv-meta">{item.distributed_quantity||0} currently out</p>
        </button>)}</div>}
    </>}

    {selected&&!historyOpen&&<section className="panel tracking-chosen">
      <div>
        <p>{sectionTitle(selectedResource?.category)} · {selectedResource?`${remaining(selectedResource)} of ${selectedResource.total_quantity} left`:'Loading stock…'}</p>
      </div>
      <div className="tracking-chosen-actions">
        <button type="button" onClick={openHistory}>ISSUE HISTORY</button>
        <button type="button" className="secondary" onClick={()=>choose('')}>CHANGE ITEM</button>
      </div>
    </section>}

    {selected&&historyOpen&&!personId&&<>
      <section className="panel tracking-chosen">
        <div>
          <h2>{selectedResource?.name||'Selected resource'}</h2>
          <p>{data?`${data.stats.uniqueParticipants} participant${data.stats.uniqueParticipants===1?'':'s'} · ${data.stats.uniqueVolunteers||0} volunteer${data.stats.uniqueVolunteers===1?'':'s'} · ${extras} extra${extras===1?'':'s'} (+1) · ${data.stats.outstanding} still out`:'Loading issue history…'}</p>
        </div>
        <button type="button" className="secondary" onClick={()=>choose('')}>CHANGE ITEM</button>
      </section>

      {!data&&!error&&<section className="panel" aria-busy="true">Loading issue history…</section>}

      {data&&<>
        <section className="tracking-tools">
          <label>Search people
            <input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Name, email, team, hall, seat, ID, or volunteer card"/>
          </label>
          <div className="tracking-filters" role="group" aria-label="Who received this item">
            <button type="button" className={audience==='all'?'':'secondary'} aria-pressed={audience==='all'} onClick={()=>setAudience('all')}>ALL</button>
            <button type="button" className={audience==='participants'?'':'secondary'} aria-pressed={audience==='participants'} onClick={()=>setAudience('participants')}>PARTICIPANTS</button>
            <button type="button" className={audience==='volunteers'?'':'secondary'} aria-pressed={audience==='volunteers'} onClick={()=>setAudience('volunteers')}>VOLUNTEERS</button>
          </div>
          <div className="tracking-filters" role="group" aria-label="Issue status">
            <button type="button" className={filter==='all'?'':'secondary'} aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>ALL</button>
            <button type="button" className={filter==='out'?'':'secondary'} aria-pressed={filter==='out'} onClick={()=>setFilter('out')}>STILL OUT</button>
            <button type="button" className={filter==='clear'?'':'secondary'} aria-pressed={filter==='clear'} onClick={()=>setFilter('clear')}>RETURNED</button>
          </div>
          <button type="button" className="secondary" onClick={exportCsv} disabled={!shown.length&&!shownVolunteers.length&&!extras}>EXPORT CSV</button>
        </section>

        {shown.length===0&&shownVolunteers.length===0
          ?<section className="panel empty"><h2>No matching issues</h2><p>{(audience==='volunteers'?data.volunteers?.length:audience==='participants'?data.participants.length:(data.participants.length||data.volunteers?.length))?'Try another search or status filter.':audience==='volunteers'?'No volunteer has received this item yet. Volunteer issues appear here after a volunteer card scan.':'Nobody has received this item yet. Issues appear here after a badge tap.'}</p></section>
          :<>
            {audience!=='volunteers'&&shown.length>0&&<section className="panel tracking-people-panel" aria-label="Participants who received this item">
              <h2>Participants</h2>
              <ul className="tracking-people">{shown.map(item=>{
                const outstanding=Boolean(item.outstanding);
                return <li key={item.participant.id}>
                  <button type="button" className={`tracking-person ${outstanding?'is-out':'is-clear'}`} onClick={()=>setPersonId(item.participant.id)}>
                    <span>
                      <strong>{item.participant.name}</strong>
                      <small>{item.participant.participant_id}{item.participant.team_id?` · Team ${item.participant.team_id}`:' · No team'}</small>
                    </span>
                    <em>{outstanding?'STILL OUT':'RETURNED'}</em>
                  </button>
                </li>;
              })}</ul>
            </section>}
            {audience!=='participants'&&shownVolunteers.length>0&&<section className="panel tracking-people-panel" aria-label="Volunteers who received this item">
              <h2>Volunteers</h2>
              <ul className="tracking-people">{shownVolunteers.map(item=>{
                const outstanding=Boolean(item.outstanding);
                return <li key={volunteerKey(item)}>
                  <button type="button" className={`tracking-person ${outstanding?'is-out':'is-clear'}`} onClick={()=>setPersonId(volunteerKey(item))}>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.volunteerId?`${item.volunteerId} · `:''}{item.cardCode}{item.assigned?'':' · Unassigned card'}</small>
                    </span>
                    <em>{outstanding?'STILL OUT':'RETURNED'}</em>
                  </button>
                </li>;
              })}</ul>
            </section>}
          </>}
      </>}
    </>}

    {selected&&historyOpen&&personId&&<>
      {!selectedPerson&&!selectedVolunteer&&!error&&<section className="panel" aria-busy="true">Loading issue details…</section>}
      {selectedVolunteer&&(()=>{
        const item=selectedVolunteer;
        const outstanding=Boolean(item.outstanding);
        return <article className={`panel tracking-card ${outstanding?'is-out':'is-clear'}`}>
          <div className="tracking-card-head">
            <div>
              <p>Volunteer · {item.cardCode}{item.assigned?'':' · Unassigned card'}</p>
            </div>
            <strong className="tracking-state">{outstanding?'STILL OUT':'RETURNED'}</strong>
          </div>
          <dl className="tracking-facts">
            {item.volunteerId&&<div><dt>Volunteer ID</dt><dd>{item.volunteerId}</dd></div>}
            <div><dt>Card</dt><dd>{item.cardCode}</dd></div>
            <div><dt>Assignment</dt><dd>{item.assigned?item.name:'Unassigned volunteer'}</dd></div>
            <div><dt>Issue time</dt><dd><time dateTime={item.issuedAt||undefined}>{formatWhen(item.issuedAt)}</time>{item.issuedAt?<small>{ago(item.issuedAt)}</small>:null}</dd></div>
            <div><dt>Issued by</dt><dd>{item.issuedBy||'Volunteer unavailable'}</dd></div>
            <div><dt>Return time</dt><dd>{item.returnedAt?<><time dateTime={item.returnedAt}>{formatWhen(item.returnedAt)}</time><small>{ago(item.returnedAt)}</small></>:'Not returned'}</dd></div>
            <div><dt>Returned by</dt><dd>{item.returnedBy||(outstanding?'Still with volunteer':'—')}</dd></div>
            <div><dt>Issued / returned</dt><dd>{item.claims} issued · {item.returns} returned</dd></div>
            <div><dt>{outstanding?'Held for':'Last activity'}</dt><dd>{outstanding?heldFor(item.issuedAt):formatWhen(item.lastActivity)}</dd></div>
          </dl>
          {item.events?.length>0&&<div className="tracking-history">
            <h3>Issue history</h3>
            <ol>{item.events.map(event=><li key={event.id}><strong>{event.action==='return'?'Returned':'Issued'}</strong> <time dateTime={event.timestamp}>{formatWhen(event.timestamp)}</time> · {event.volunteer||'Volunteer unavailable'}</li>)}</ol>
          </div>}
        </article>;
      })()}
      {selectedPerson&&(()=>{
        const item=selectedPerson;
        const outstanding=Boolean(item.outstanding);
        const seat=place(item.participant);
        return <article className={`panel tracking-card ${outstanding?'is-out':'is-clear'}`}>
          <div className="tracking-card-head">
            <div>
              <p>{item.participant.participant_id}{item.participant.team_id?` · Team ${item.participant.team_id}`:' · No team'}{item.participant.track?` · ${item.participant.track}`:''}</p>
            </div>
            <strong className="tracking-state">{outstanding?'STILL OUT':'RETURNED'}</strong>
          </div>
          <dl className="tracking-facts">
            <div><dt>Email</dt><dd>{item.participant.email||'—'}</dd></div>
            <div><dt>Hall / seat</dt><dd>{seat||'Not assigned'}</dd></div>
            {item.participant.college&&<div><dt>College</dt><dd>{item.participant.college}</dd></div>}
            {item.participant.mobile&&<div><dt>Mobile</dt><dd>{item.participant.mobile}</dd></div>}
            <div><dt>Issue time</dt><dd><time dateTime={item.issuedAt||undefined}>{formatWhen(item.issuedAt)}</time>{item.issuedAt?<small>{ago(item.issuedAt)}</small>:null}</dd></div>
            <div><dt>Issued by</dt><dd>{item.issuedBy||'Volunteer unavailable'}</dd></div>
            <div><dt>Return time</dt><dd>{item.returnedAt?<><time dateTime={item.returnedAt}>{formatWhen(item.returnedAt)}</time><small>{ago(item.returnedAt)}</small></>:'Not returned'}</dd></div>
            {!outstanding&&item.returnedByTeammate&&<div><dt>Brought back by</dt><dd>{item.returnedByTeammate} (teammate)</dd></div>}
            <div><dt>Returned by</dt><dd>{item.returnedBy||(outstanding?'Still with participant':'—')}</dd></div>
            <div><dt>Issued / returned</dt><dd>{item.claims} issued · {item.returns} returned</dd></div>
            <div><dt>{outstanding?'Held for':'Last activity'}</dt><dd>{outstanding?heldFor(item.issuedAt):formatWhen(item.lastActivity)}</dd></div>
          </dl>
          {item.events?.length>0&&<div className="tracking-history">
            <h3>Issue history</h3>
            <ol>{item.events.map(event=><li key={event.id}><strong>{event.action==='return'?'Returned':'Issued'}</strong> <time dateTime={event.timestamp}>{formatWhen(event.timestamp)}</time> · {event.volunteer||'Volunteer unavailable'}</li>)}</ol>
          </div>}
        </article>;
      })()}
    </>}

  </main>;
}
