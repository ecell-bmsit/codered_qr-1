import {useEffect,useMemo,useState} from 'react';
import {useParams} from 'react-router-dom';
import {api} from '../api';
import {BackButton} from '../BackButton';

export function ParticipantDetail(){
  const {id}=useParams();
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('all');
  const [newEmail,setNewEmail]=useState('');
  const [emailNotice,setEmailNotice]=useState('');
  async function changeEmail(e){
    e.preventDefault();
    setEmailNotice('');
    if(!confirm(`Change ${data.participant.name}'s login email to ${newEmail}?`))return;
    try{
      const result=await api(`/api/admin/participants/${encodeURIComponent(id)}/email`,{method:'PATCH',body:JSON.stringify({email:newEmail})});
      setData(current=>({...current,participant:{...current.participant,email:result.participant.email}}));
      setNewEmail('');
      setEmailNotice(result.message);
    }catch(cause){setEmailNotice(cause.message);}
  }
  useEffect(()=>{api(`/api/admin/participants/${encodeURIComponent(id)}`).then(setData).catch(e=>setError(e.message));},[id]);
  const activity=useMemo(()=>{
    if(!data)return[];
    if(filter==='all')return data.transactions;
    return data.transactions.filter(item=>(item.resource?.category||'other')===filter);
  },[data,filter]);
  if(!data)return <main className="center"><section className="panel"><h1>{error||'Loading participant…'}</h1><BackButton to="/admin/participants"/></section></main>;
  const p=data.participant;
  const categories=[...new Set(data.transactions.map(item=>item.resource?.category||'other'))];
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/admin/participants"/>
      <div>
        <h1>{p.name}</h1>
      </div>
    </header>
    <section className="panel assignment">
      <dl>
        <div><dt>Email</dt><dd>{p.email}</dd></div>
        <div><dt>Participant ID</dt><dd>{p.participantId}</dd></div>
        <div><dt>Team</dt><dd>{p.teamId||'Not assigned'}</dd></div>
        <div><dt>Track</dt><dd>{p.track||'Not assigned'}</dd></div>
        <div><dt>Hall / seat</dt><dd>{[p.hall,p.seatNumber].filter(Boolean).join(' · ')||'Not assigned'}</dd></div>
        <div><dt>Team role</dt><dd>{p.team_role||'—'}</dd></div>
        <div><dt>Mobile</dt><dd>{p.mobile||'—'}</dd></div>
        <div><dt>Gender</dt><dd>{p.gender||'—'}</dd></div>
        <div><dt>Location</dt><dd>{p.location||'—'}</dd></div>
        <div><dt>College</dt><dd>{p.college||'—'}</dd></div>
        <div><dt>Onboarding</dt><dd>{p.onboarding_completed?'Complete':'Pending'}</dd></div>
      </dl>
      <form className="inline-form" onSubmit={changeEmail}>
        <label>Change login email<input type="email" value={newEmail} onChange={e=>setNewEmail(e.target.value)} placeholder="Corrected email address" required/></label>
        <button className="secondary">Update email</button>
      </form>
      {emailNotice&&<p className="notice" role="status">{emailNotice}</p>}
    </section>
    <section className="detail-grid">
      <div>
        <div className="section-heading">
          <h2>Resource activity</h2>
          <label>Filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All categories</option>{categories.map(category=><option key={category}>{category}</option>)}</select></label>
        </div>
        {activity.length===0?<div className="panel empty">No matching resource activity.</div>
          :<div className="review-list">{activity.map(item=><article className="panel activity-row" key={item.id}><div><strong>{item.resource?.name||'Deleted resource'}</strong><small>{item.volunteer?.name?`Handled by ${item.volunteer.name}`:'Volunteer unavailable'} · {new Date(item.occurredAt).toLocaleString()}</small></div><span className={`badge ${item.action}`}>{item.action}</span></article>)}</div>}
      </div>
      <div>
        <h2>Help requests</h2>
        {data.helpRequests.length===0?<div className="panel empty">No help requests.</div>
          :<div className="review-list">{data.helpRequests.map(item=><article className="panel" key={item.id}><p className="eyebrow">{item.priority} · {item.category}</p><p>{item.description}</p><strong>{item.status.toUpperCase()}</strong></article>)}</div>}
      </div>
    </section>
  </main>;
}
