import {Link} from 'react-router-dom';
import {useEffect,useState} from 'react';
import {api} from '../api';
import {useAuth} from '../auth';

export function VenturexAdmin(){
  const {logout}=useAuth();
  const [participants,setParticipants]=useState([]);
  const [resources,setResources]=useState([]);
  const [requests,setRequests]=useState([]);
  const [staff,setStaff]=useState([]);
  const [access,setAccess]=useState([]);
  const [badges,setBadges]=useState([]);
  const [assign,setAssign]=useState({badge:'',participantId:''});
  const [volunteerCard,setVolunteerCard]=useState({code:'',staffId:'',role:'volunteer'});
  const [volunteerCards,setVolunteerCards]=useState([]);
  const [lostBadge,setLostBadge]=useState('');
  const [wifi,setWifi]=useState({ssid:'',password:''});
  const [challenges,setChallenges]=useState(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [search,setSearch]=useState('');
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState('');
  useEffect(()=>{
    Promise.all([
      api('/api/venturex/admin/roster'),api('/api/venturex/admin/resources'),
      api('/api/venturex/help'),api('/api/venturex/admin/staff'),api('/api/venturex/staff/access'),
      api('/api/venturex/admin/badges'),api('/api/volunteer/qr')
    ]).then(([roster,stock,help,accounts,grants,printed,cards])=>{
      setParticipants(roster.participants);setResources(stock.resources);setRequests(help.helpRequests);
      setStaff(accounts.staff);setAccess(grants.access);setBadges(printed.badges);setVolunteerCards(cards.cards||[]);
    }).catch(cause=>setLoadError(cause.message)).finally(()=>setLoading(false));
    api('/api/venturex/wifi').then(network=>setWifi({ssid:network.ssid||'',password:network.password||''})).catch(()=>{});
    api('/api/venturex/challenges').then(setChallenges).catch(()=>{});
  },[]);
  async function createResource(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{const form=event.currentTarget;const values=Object.fromEntries(new FormData(form));
      const result=await api('/api/venturex/admin/resources',{method:'POST',body:JSON.stringify({...values,totalQuantity:Number(values.totalQuantity)})});
      setResources(current=>[...current,result.resource].sort((a,b)=>a.name.localeCompare(b.name)));form.reset();setNotice('Resource created.');
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function setQuantity(item,quantity){
    setBusy(true);setError('');
    try{const result=await api(`/api/venturex/admin/resources/${item.id}`,{method:'PATCH',body:JSON.stringify({totalQuantity:Number(quantity)})});
      setResources(current=>current.map(row=>row.id===item.id?result.resource:row));setNotice('Quantity updated.');
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function publish(event){
    event.preventDefault();setBusy(true);setError('');
    try{const form=event.currentTarget;await api('/api/venturex/announcements',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});form.reset();setNotice('Announcement published.');}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function resolve(id){
    setBusy(true);setError('');
    try{await api(`/api/venturex/help/${id}/resolve`,{method:'PATCH'});setRequests(current=>current.map(row=>row.id===id?{...row,status:'resolved'}:row));}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function assignBadge(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{
      const issued=await api('/api/venturex/badges/issue',{method:'POST',body:JSON.stringify({participantId:assign.participantId})});
      await api(`/api/venturex/qr/${assign.badge}/assignment`,{method:'PUT',body:JSON.stringify({tagId:issued.tagId})});
      setBadges(current=>current.map(row=>row.badge_number===assign.badge?{...row,tag_id:issued.tagId}:row));
      setNotice(`Assigned ${assign.badge}.`);
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function assignVolunteerCard(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{
      await api(`/api/volunteer/qr/${volunteerCard.code}/assignment`,{method:'PUT',body:JSON.stringify({staffId:volunteerCard.staffId,role:volunteerCard.role})});
      const cards=await api('/api/volunteer/qr');
      setVolunteerCards(cards.cards||[]);
      setNotice(`Assigned ${volunteerCard.code}.`);
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function markLost(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{await api(`/api/venturex/qr/${lostBadge}/revoke`,{method:'PATCH',body:JSON.stringify({status:'lost'})});setBadges(current=>current.map(row=>row.badge_number===lostBadge?{...row,tag_id:null}:row));setNotice(`${lostBadge} marked lost and can be reissued.`);}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function saveWifi(event){
    event.preventDefault();setBusy(true);setError('');
    try{const result=await api('/api/venturex/wifi',{method:'PUT',body:JSON.stringify(wifi)});setWifi({ssid:result.ssid,password:result.password});setNotice('VentureX Wi-Fi saved.');}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function challengeAction(action,submission){
    if(action==='start'&&!window.confirm('Start the shared 24-hour VentureX timer now?'))return;
    if(action==='finalize'&&!window.confirm('Finalize VentureX results? Rankings will be locked.'))return;
    setBusy(true);setError('');
    try{await api('/api/venturex/challenges/action',{method:'POST',body:JSON.stringify({action,submission,note:action==='rejected'?'Needs more detail':''})});setChallenges(await api('/api/venturex/challenges'));setNotice('Challenge update saved.');}
    catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function toggle(person){
    const enabled=!access.some(row=>row.staff_id===person.id&&row.staff_role===person.role);
    setBusy(true);setError('');
    try{await api('/api/venturex/staff/access',{method:'PUT',body:JSON.stringify({staffId:person.id,role:person.role,enabled})});
      setAccess(current=>enabled?[...current,{staff_id:person.id,staff_role:person.role}]:current.filter(row=>row.staff_id!==person.id||row.staff_role!==person.role));
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  const shown=participants.filter(person=>`${person.name} ${person.email} ${person.participant_id} ${person.team_id||''}`.toLowerCase().includes(search.toLowerCase()));
  if(loadError)return <main className="shell volunteer-shell"><header><h1>Event administration</h1><button className="secondary" onClick={logout}>Log out</button></header><section className="panel"><p role="alert">Event data could not load: {loadError}</p><button type="button" onClick={()=>window.location.reload()}>Retry loading</button></section></main>;
  return <main className="shell volunteer-shell"><header><div><p className="eyebrow">VENTUREX 26</p><h1>Event administration</h1></div><div><button className="secondary" onClick={logout}>Log out</button></div></header>
    <nav className="volunteer-nav" aria-label="Administration sections"><a href="#vx-participants">Participants</a><a href="#vx-resources">Resources</a><a href="#vx-announcements">Announcements</a><a href="#vx-help">Help queue</a><a href="#vx-badges">Badges</a><a href="#vx-wifi">Wi-Fi</a><a href="#vx-challenges">Challenges</a><a href="#vx-cards">Volunteer cards</a><a href="#vx-access">Staff access</a></nav>
    {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
    {loading&&<p role="status">Loading event administration…</p>}
    <section className="panel" id="vx-participants"><h2>Participants ({participants.length})</h2><label>Search roster<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Name, email, ID or team"/></label>{!loading&&shown.length===0&&<p>{search?'No participants match this search.':'No participants are registered yet.'}</p>}<div className="review-list">{shown.map(person=><article key={person.id} className="staff-row"><strong>{person.name}</strong><span>{person.participant_id} · {person.email} · {person.team_id||'No team'}</span></article>)}</div></section>
    <section className="panel" id="vx-resources"><h2>Resources</h2><p><Link to="/venturex/resources">Resource tracking</Link></p><form onSubmit={createResource}><label>Name<input name="name" required maxLength={100}/></label><label>Category<select name="category"><option value="food">Food</option><option value="accommodation">Accommodation</option><option value="chill_room">Chill room</option><option value="coffee">Coffee</option><option value="other">Other</option></select></label><label>Quantity<input name="totalQuantity" type="number" min="0" max="100000" required/></label><button disabled={busy}>Add resource</button></form><div className="review-list">{resources.map(item=><ResourceRow key={item.id} item={item} busy={busy} onSave={setQuantity}/>)}</div></section>
    <section className="panel" id="vx-announcements"><h2>Announcement</h2><form onSubmit={publish}><label>Title<input name="title" maxLength={120} required/></label><label>Message<textarea name="message" maxLength={1000} required/></label><label>Audience<select name="audience"><option value="all">Everyone</option><option value="participants">Participants</option><option value="volunteers">Volunteers</option></select></label><label>Priority<select name="priority"><option value="medium">Medium</option><option value="low">Low</option><option value="high">High</option></select></label><button disabled={busy}>Publish</button></form></section>
    <section className="panel" id="vx-help"><h2>Help queue</h2>{requests.map(item=><article className="staff-row" key={item.id}><span>{item.description} · {item.status}</span>{item.status==='pending'&&<button disabled={busy} onClick={()=>resolve(item.id)}>Resolve</button>}</article>)}</section>
    <section className="panel" id="vx-badges"><h2>Printed badges</h2><p>{badges.filter(badge=>!badge.tag_id).length} unassigned of {badges.length}.</p>
      <form onSubmit={assignBadge}><label>Badge<select value={assign.badge} onChange={event=>setAssign({...assign,badge:event.target.value})} required><option value="">Choose VX26 badge</option>{badges.filter(badge=>!badge.tag_id).map(badge=><option key={badge.badge_number} value={badge.badge_number}>{badge.badge_number}</option>)}</select></label>
        <label>Participant<select value={assign.participantId} onChange={event=>setAssign({...assign,participantId:event.target.value})} required><option value="">Choose participant</option>{participants.map(person=><option key={person.id} value={person.id}>{person.name} · {person.participant_id}</option>)}</select></label>
        <button disabled={busy}>Assign badge</button></form>
      <form onSubmit={markLost}><label>Lost badge<select value={lostBadge} onChange={event=>setLostBadge(event.target.value)} required><option value="">Choose assigned badge</option>{badges.filter(badge=>badge.tag_id).map(badge=><option key={badge.badge_number} value={badge.badge_number}>{badge.badge_number}</option>)}</select></label><button disabled={busy}>Mark lost and free number</button></form>
    </section>
    <section className="panel" id="vx-wifi"><h2>Wi-Fi</h2><form onSubmit={saveWifi}><label>SSID<input value={wifi.ssid} onChange={event=>setWifi({...wifi,ssid:event.target.value})} required maxLength={32}/></label><label>Password<input value={wifi.password} onChange={event=>setWifi({...wifi,password:event.target.value})} required maxLength={64}/></label><button disabled={busy}>Save Wi-Fi</button></form></section>
    <section className="panel" id="vx-challenges"><h2>Challenges</h2><p>{challenges?.timer?.finalized_at?'Results finalized':challenges?.timer?.started_at?'Timer started':'Timer not started'}</p><button disabled={busy||!challenges||Boolean(challenges.timer?.started_at)} onClick={()=>challengeAction('start')}>Start 24-hour timer</button><button disabled={busy||!challenges?.timer?.started_at||Boolean(challenges.timer?.finalized_at)} onClick={()=>challengeAction('finalize')}>Finalize results</button>
      {(challenges?.pending||[]).map(item=><article className="staff-row" key={item.id}><span>{item.proof_text}</span><button disabled={busy} onClick={()=>challengeAction('approved',item.id)}>Approve</button><button disabled={busy} onClick={()=>challengeAction('rejected',item.id)}>Reject</button></article>)}
    </section>
    <section className="panel" id="vx-cards"><h2>Volunteer cards</h2><p>Cards identify staff and never sign anyone in. {volunteerCards.filter(card=>!card.staff_id&&!card.roster_volunteer_id).length} unassigned of {volunteerCards.length}.</p>
      <form onSubmit={assignVolunteerCard}><label>Card<select value={volunteerCard.code} onChange={event=>setVolunteerCard({...volunteerCard,code:event.target.value})} required><option value="">Choose card</option>{volunteerCards.filter(card=>!card.staff_id&&!card.roster_volunteer_id).map(card=><option key={card.card_code} value={card.card_code}>{card.card_code}</option>)}</select></label>
        <label>Staff<select value={`${volunteerCard.role}:${volunteerCard.staffId}`} onChange={event=>{const [role,staffId]=event.target.value.split(':');setVolunteerCard({...volunteerCard,role,staffId});}} required><option value="volunteer:">Choose staff</option>{staff.filter(person=>access.some(row=>row.staff_id===person.id&&row.staff_role===person.role)).map(person=><option key={`${person.role}-${person.id}`} value={`${person.role}:${person.id}`}>{person.name} · {person.role}</option>)}</select></label>
        <button disabled={busy}>Assign volunteer card</button></form>
      {volunteerCards.filter(card=>card.staff_id).map(card=><article className="staff-row" key={card.card_code}><span>{card.card_code} · {card.staff_role}</span><button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');setNotice('');try{await api(`/api/volunteer/qr/${card.card_code}/unassign`,{method:'PATCH'});const cards=await api('/api/volunteer/qr');setVolunteerCards(cards.cards||[]);setNotice(`Unassigned ${card.card_code}.`);}catch(cause){setError(cause.message);}finally{setBusy(false);}}}>Unassign</button></article>)}
    </section>
    <section className="panel" id="vx-access"><h2>Staff access</h2><p>Grant VentureX access to existing staff accounts.</p>{staff.map(person=><article className="staff-row" key={`${person.role}-${person.id}`}><span>{person.name} · {person.role} · {person.email}</span><button disabled={busy} onClick={()=>toggle(person)}>{access.some(row=>row.staff_id===person.id&&row.staff_role===person.role)?'Remove access':'Grant access'}</button></article>)}</section>
  </main>;
}

function ResourceRow({item,busy,onSave}){
  const [quantity,setQuantity]=useState(item.total_quantity);
  useEffect(()=>setQuantity(item.total_quantity),[item.total_quantity]);
  return <form className="staff-row" onSubmit={event=>{event.preventDefault();onSave(item,quantity);}}><span>{item.name} · {item.distributed_quantity} distributed</span><input aria-label={`${item.name} total quantity`} type="number" min={item.distributed_quantity} max="100000" value={quantity} onChange={event=>setQuantity(event.target.value)}/><button disabled={busy}>Save</button></form>;
}
