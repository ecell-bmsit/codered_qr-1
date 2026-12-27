import {useEffect,useMemo,useState} from 'react';
import QRCode from 'react-qr-code';
import {api} from '../api';
import {BackButton} from '../BackButton';

export function BadgeRegistry(){
  const [teams,setTeams]=useState(null);
  const [badges,setBadges]=useState([]);
  const [roster,setRoster]=useState([]);
  const [assign,setAssign]=useState({badge:'',participantId:''});
  const [lostBadge,setLostBadge]=useState('');
  const [unlinkBadge,setUnlinkBadge]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [query,setQuery]=useState('');
  const load=()=>Promise.allSettled([api('/api/badges/registry'),api('/api/qr'),api('/api/admin/roster')]).then(([registry,printed,people])=>{
    if(registry.status==='rejected')throw registry.reason;
    setTeams(registry.value.teams);
    if(printed.status==='fulfilled')setBadges(printed.value.badges||[]);
    else setError(printed.reason.message);
    if(people.status==='fulfilled')setRoster(people.value.roster||[]);
  });
  useEffect(()=>{load().catch(e=>setError(e.message));},[]);
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    if(!teams||!needle)return teams||[];
    return teams.filter(t=>`${t.teamId} ${t.members.map(m=>m.name).join(' ')}`.toLowerCase().includes(needle));
  },[teams,query]);
  const assignedCount=badges.filter(badge=>badge.tag_id||badge.roster_volunteer_id).length;
  const available=badges.filter(badge=>!badge.tag_id&&!badge.roster_volunteer_id);
  const printedFor=useMemo(()=>new Map(badges.filter(badge=>badge.tag_id).map(badge=>[badge.tag_id,badge.badge_number])),[badges]);
  async function assignBadge(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{
      const issued=await api('/api/badges/issue',{method:'POST',body:JSON.stringify({participantId:assign.participantId})});
      await api(`/api/qr/${assign.badge}/assignment`,{method:'PUT',body:JSON.stringify({tagId:issued.tag.id})});
      setNotice(`Assigned ${assign.badge}.`);
      await load();
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function markLost(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{
      await api(`/api/qr/${lostBadge}/revoke`,{method:'PATCH',body:JSON.stringify({status:'lost'})});
      setNotice(`${lostBadge} marked lost. The printed number stays bound to the inactive identity.`);
      setLostBadge('');
      await load();
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }
  async function unlink(event){
    event.preventDefault();
    if(!confirm(`Unlink ${unlinkBadge} from its participant? Anyone can then scan it to link it.`))return;
    setBusy(true);setError('');setNotice('');
    try{
      const result=await api(`/api/qr/${unlinkBadge}/unlink`,{method:'PATCH'});
      setNotice(result.message);
      setUnlinkBadge('');
      await load();
    }catch(cause){setError(cause.message);}finally{setBusy(false);}
  }

  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/"/>
      <div>
        <h1>QR badges by team</h1>
      </div>
    </header>
    {error&&<p className="error" role="alert">{error}</p>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    <section className="panel">
      <h2>Printed CodeRed badges</h2>
      <p>{available.length} unassigned of {badges.length}.</p>
      <form onSubmit={assignBadge}>
        <label>Badge<select value={assign.badge} onChange={event=>setAssign({...assign,badge:event.target.value})} required><option value="">Choose CR26 badge</option>{available.map(badge=><option key={badge.badge_number} value={badge.badge_number}>{badge.badge_number}</option>)}</select></label>
        <label>Participant<select value={assign.participantId} onChange={event=>setAssign({...assign,participantId:event.target.value})} required><option value="">Choose participant</option>{roster.map(person=><option key={person.id} value={person.id}>{person.name} · {person.participant_id}</option>)}</select></label>
        <button disabled={busy}>Assign printed badge</button>
      </form>
      <form onSubmit={markLost}>
        <label>Lost badge<select value={lostBadge} onChange={event=>setLostBadge(event.target.value)} required><option value="">Choose assigned badge</option>{badges.filter(badge=>badge.tag_id).map(badge=><option key={badge.badge_number} value={badge.badge_number}>{badge.badge_number}</option>)}</select></label>
        <button disabled={busy}>Mark lost and keep number</button>
      </form>
      <form onSubmit={unlink}>
        <label>Linked by mistake<select value={unlinkBadge} onChange={event=>setUnlinkBadge(event.target.value)} required><option value="">Choose linked badge</option>{badges.filter(badge=>badge.tag_id).map(badge=><option key={badge.badge_number} value={badge.badge_number}>{badge.badge_number}</option>)}</select></label>
        <button disabled={busy}>Unlink badge</button>
      </form>
    </section>
    <section className="panel admin-tag-tools">
      <p className="muted">{teams?`${assignedCount} printed QR badges assigned`:'Loading badges…'}</p>
      <label>Search team or name<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <button type="button" onClick={()=>window.print()}>Print</button>
    </section>
    {teams&&shown.length===0&&<div className="panel empty">No issued badges found.</div>}
    {shown.map(team=><section key={team.teamId}>
      <h2>Team {team.teamId}</h2>
      <div className="admin-tag-grid">{team.members.map(m=>{
        const printed=printedFor.get(m.tag.id);
        const qrValue=printed?`${window.location.origin}/qr/${printed}`:null;
        return <article className="panel" key={m.id}>
        {qrValue
          ?<div className="admin-tag-qr"><QRCode value={qrValue} size={128}/></div>
          :<p className="error">No QR linked yet.</p>}
        <p><strong>{m.name}</strong></p>
        {printed&&<p>{printed}</p>}
      </article>;
      })}</div>
    </section>)}
  </main>;
}
