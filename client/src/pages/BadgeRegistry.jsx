import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import QRCode from 'react-qr-code';
import {api} from '../api';

const STATE_LABEL={issued:'ISSUED',written:'WRITTEN'};

function exportCsv(teams){
  const rows=[['Team','Participant ID','Name','Role','State','Link']];
  for(const team of teams)for(const m of team.members)rows.push([team.teamId,m.participantId,m.name,m.teamRole||'',m.tag.state,m.tag.url||'']);
  const csv=rows.map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(',')).join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='nfc-tags-by-team.csv';a.click();URL.revokeObjectURL(a.href);
}

export function BadgeRegistry(){
  const [teams,setTeams]=useState(null);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  useEffect(()=>{api('/api/badges/registry').then(r=>setTeams(r.teams)).catch(e=>setError(e.message));},[]);
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    if(!teams||!needle)return teams||[];
    return teams.filter(t=>`${t.teamId} ${t.members.map(m=>`${m.name} ${m.participantId}`).join(' ')}`.toLowerCase().includes(needle));
  },[teams,query]);
  const total=(teams||[]).reduce((sum,t)=>sum+t.members.length,0);

  return <main className="shell">
    <header><div><p className="eyebrow">NFC TAGS</p><h1>Issued tags by team</h1></div><Link to="/">Admin home</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="panel">
      <p className="muted">{teams?`${total} tags issued across ${teams.length} teams`:'Loading tags…'}</p>
      <label>Search team, name, or ID<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <button type="button" disabled={!teams?.length} onClick={()=>exportCsv(teams)}>EXPORT CSV</button>
      <button type="button" onClick={()=>window.print()}>PRINT</button>
    </section>
    {teams&&shown.length===0&&<div className="panel empty">No issued tags found.</div>}
    {shown.map(team=><section key={team.teamId}>
      <h2>Team {team.teamId}</h2>
      <div className="review-list">{team.members.map(m=><article className="panel" key={m.id} style={{display:'flex',gap:'1rem',alignItems:'center',flexWrap:'wrap'}}>
        {m.tag.url?<div style={{background:'#fff',padding:8,lineHeight:0}}><QRCode value={m.tag.url} size={112}/></div>:null}
        <div style={{minWidth:0,flex:1}}>
          <strong>{m.name}</strong> <small>{m.participantId}{m.teamRole==='leader'?' · Leader':''}</small>
          <p><span className="badge">{STATE_LABEL[m.tag.state]||m.tag.state.toUpperCase()}</span></p>
          {m.tag.url
            ?<p style={{wordBreak:'break-all'}}><a href={m.tag.url} target="_blank" rel="noreferrer">{m.tag.url}</a> <button type="button" onClick={()=>navigator.clipboard?.writeText(m.tag.url)}>COPY</button></p>
            :<p className="error">Link cannot be recovered (encryption key changed). Reissue this tag.</p>}
        </div>
      </article>)}</div>
    </section>)}
  </main>;
}
