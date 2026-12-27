import {VolunteerCheckin} from './VolunteerCheckin';
import {useEffect,useState} from 'react';
import {api} from '../api';
import {BackButton} from '../BackButton';

export function StaffManagement(){
  const [staff,setStaff]=useState(null);
  const [cards,setCards]=useState(null);
  const [volunteerCard,setVolunteerCard]=useState({code:'',staffId:'',role:'volunteer'});
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=()=>Promise.all([api('/api/admin/staff'),api('/api/volunteer/qr').catch(()=>({cards:[]}))]).then(([accounts,printed])=>{setStaff(accounts.staff);setCards(printed.cards||[]);});
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  async function create(e){
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try{
      const formEl=e.currentTarget;
      const form=Object.fromEntries(new FormData(formEl));
      const result=await api('/api/admin/staff',{method:'POST',body:JSON.stringify(form)});
      setNotice(result.message);
      formEl.reset();
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/"/>
      <div>
        <h1>Staff accounts</h1>
      </div>
    </header>
    {notice&&<p className="notice" role="status">{notice}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="admin-overview-grid">
      <div className="admin-section-stack">
        <section className="panel">
          <h2>Create account</h2>
          <p className="muted">Staff sign in with this email and password. Share credentials privately.</p>
          <form onSubmit={create}>
            <label>Full name<input name="name" required minLength="2" maxLength="100" autoComplete="name"/></label>
            <label>Email<input name="email" type="email" required autoComplete="email"/></label>
            <label>Role<select name="role" required defaultValue=""><option value="" disabled>Select role</option><option value="volunteer">Volunteer</option><option value="admin">Administrator</option></select></label>
            <label>Temporary password<input name="password" type="password" required minLength="10" autoComplete="new-password"/></label>
            <button disabled={busy}>{busy?'Creating…':'Create staff account'}</button>
          </form>
        </section>
        <VolunteerCheckin onAssigned={volunteer=>setCards(current=>current?.map(card=>card.card_code===volunteer.cardCode?{...card,roster_volunteer_id:volunteer.id}:card))}/>
      </div>
      <section>
        <h2>Current staff</h2>
        {staff===null?<div className="panel" aria-busy="true">Loading staff…</div>
          :staff.length===0?<div className="panel empty">No staff accounts found.</div>
          :<div className="review-list">{staff.map(person=><article className="panel staff-row" key={`${person.role}-${person.id}`}><div><strong>{person.name}</strong><small>{person.email}</small></div><span className="badge">{person.role}</span></article>)}</div>}
      </section>
    </section>
    <section className="panel">
      <h2>Volunteer cards</h2>
      <p className="muted">Cards identify staff and never sign anyone in. Event access is granted separately from the card.</p>
      {cards===null?<p>Loading cards…</p>:<p>{cards.filter(card=>!card.staff_id&&!card.roster_volunteer_id).length} unassigned of {cards.length}.</p>}
      <form onSubmit={async event=>{
        event.preventDefault();
        setBusy(true);setError('');setNotice('');
        try{
          await api(`/api/volunteer/qr/${volunteerCard.code}/assignment`,{method:'PUT',body:JSON.stringify({staffId:volunteerCard.staffId,role:volunteerCard.role})});
          setNotice(`Assigned ${volunteerCard.code}.`);
          await load();
        }catch(err){setError(err.message);}
        finally{setBusy(false);}
      }}>
        <label>Card<select value={volunteerCard.code} onChange={event=>setVolunteerCard({...volunteerCard,code:event.target.value})} required><option value="">Choose card</option>{(cards||[]).filter(card=>!card.staff_id&&!card.roster_volunteer_id).map(card=><option key={card.card_code} value={card.card_code}>{card.card_code}</option>)}</select></label>
        <label>Staff<select value={`${volunteerCard.role}:${volunteerCard.staffId}`} onChange={event=>{const [role,staffId]=event.target.value.split(':');setVolunteerCard({...volunteerCard,role,staffId});}} required><option value="volunteer:">Choose staff</option>{(staff||[]).map(person=><option key={`${person.role}-${person.id}`} value={`${person.role}:${person.id}`}>{person.name} · {person.role}</option>)}</select></label>
        <button disabled={busy}>Assign volunteer card</button>
      </form>
      {(cards||[]).filter(card=>card.staff_id).map(card=><article className="staff-row" key={card.card_code}><span>{card.card_code} · {card.staff_role}</span><button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');setNotice('');try{await api(`/api/volunteer/qr/${card.card_code}/unassign`,{method:'PATCH'});setNotice(`Unassigned ${card.card_code}.`);await load();}catch(err){setError(err.message);}finally{setBusy(false);}}}>Unassign</button></article>)}
    </section>
  </main>;
}
