import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api';
import {BackButton} from '../BackButton';

const csvCell=value=>`"${String(value??'').replaceAll('"','""')}"`;

function rosterTrack(value){
  const track=value?.trim();
  switch(track?.toLowerCase()){
    case 'mystartupwave': return 'MyStartupWave';
    case 'think robotics':
    case 'thinks robotics': return 'Think Robotics';
    default: return track;
  }
}

export function ParticipantRoster(){
  const [roster,setRoster]=useState(null);
  const [query,setQuery]=useState('');
  const [track,setTrack]=useState('all');
  const [setup,setSetup]=useState('all');
  const [error,setError]=useState('');
  useEffect(()=>{
    api('/api/admin/roster')
      .then(({roster})=>setRoster(roster.map(item=>({...item,track:rosterTrack(item.track)}))))
      .catch(e=>setError(e.message));
  },[]);
  const tracks=useMemo(()=>[...new Set((roster||[]).map(item=>item.track).filter(Boolean))].sort(),[roster]);
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return (roster||[]).filter(item=>(track==='all'||item.track===track)&&(setup==='all'||(setup==='complete')===item.onboarding_completed)&&(!needle||`${item.name} ${item.email} ${item.participantId} ${item.teamId||''} ${item.hall||''} ${item.seatNumber||''}`.toLowerCase().includes(needle)));
  },[roster,query,track,setup]);
  function exportCsv(){
    const rows=[['Name','Email','Participant ID','Team','Track','Hall','Seat','Onboarding','Activity count'],...shown.map(item=>[item.name,item.email,item.participantId,item.teamId,item.track,item.hall,item.seatNumber,item.onboarding_completed?'Complete':'Pending',item.activityCount])];
    const blob=new Blob([rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
    const href=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=href;
    link.download=`codered-participants-${new Date().toISOString().slice(0,10)}.csv`;
    link.click();
    URL.revokeObjectURL(href);
  }
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/"/>
      <div>
        <h1>Event roster</h1>
      </div>
    </header>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="roster-tools panel">
      <label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name, email, ID, team, hall, or seat"/></label>
      <label>Track<select value={track} onChange={e=>setTrack(e.target.value)}><option value="all">All tracks</option>{tracks.map(value=><option key={value}>{value}</option>)}</select></label>
      <label>Onboarding<select value={setup} onChange={e=>setSetup(e.target.value)}><option value="all">Any status</option><option value="complete">Complete</option><option value="pending">Pending</option></select></label>
      <button className="secondary" disabled={!roster} onClick={exportCsv}>Export {shown.length} rows</button>
    </section>
    {!roster&&!error&&<section className="panel" aria-busy="true">Loading participant roster…</section>}
    {roster&&<>
      <p><strong>{shown.length}</strong> of {roster.length} participants</p>
      {shown.length===0?<section className="panel empty">No participants match these filters.</section>
        :<div className="roster-table" role="table" aria-label="Participant roster">
          <div className="roster-head" role="row"><span>Name</span><span>Team / track</span><span>Seat</span><span>Readiness</span></div>
          {shown.map(item=><Link role="row" className="roster-row" to={`/admin/participants/${item.id}`} key={item.id}>
            <span><strong>{item.name}</strong><small>{item.participantId} · {item.email}</small></span>
            <span><strong>{item.teamId||'No team'}</strong><small>{item.track||'No track'}</small></span>
            <span><strong>{item.hall||'—'}</strong><small>{item.seatNumber||'No seat'}</small></span>
            <span><strong>{item.onboarding_completed?'Ready':'Setup'}</strong><small>{item.activityCount} events</small></span>
          </Link>)}
        </div>}
    </>}
  </main>;
}
