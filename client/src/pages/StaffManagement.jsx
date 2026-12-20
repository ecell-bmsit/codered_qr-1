import {useEffect,useState} from 'react';
import {api} from '../api';
import {BackButton} from '../BackButton';

export function StaffManagement(){
  const [staff,setStaff]=useState(null);
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=()=>api('/api/admin/staff').then(r=>setStaff(r.staff));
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
      <section>
        <h2>Current staff</h2>
        {staff===null?<div className="panel" aria-busy="true">Loading staff…</div>
          :staff.length===0?<div className="panel empty">No staff accounts found.</div>
          :<div className="review-list">{staff.map(person=><article className="panel staff-row" key={`${person.role}-${person.id}`}><div><strong>{person.name}</strong><small>{person.email}</small></div><span className="badge">{person.role}</span></article>)}</div>}
      </section>
    </section>
  </main>;
}
