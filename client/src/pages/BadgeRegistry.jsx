import {useEffect,useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import QRCode from 'react-qr-code';
import {api} from '../api';

export function BadgeRegistry(){
  const [teams,setTeams]=useState(null);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  useEffect(()=>{api('/api/badges/registry').then(r=>setTeams(r.teams)).catch(e=>setError(e.message));},[]);
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    if(!teams||!needle)return teams||[];
    return teams.filter(t=>`${t.teamId} ${t.members.map(m=>m.name).join(' ')}`.toLowerCase().includes(needle));
  },[teams,query]);
  const total=(teams||[]).reduce((sum,t)=>sum+t.members.length,0);

  return <main className="shell">
    <header><div><p className="eyebrow">NFC TAGS</p><h1>Issued tags by team</h1></div><Link to="/">Admin home</Link></header>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="panel">
      <p className="muted">{teams?`${total} tags issued across ${teams.length} teams`:'Loading tags…'}</p>
      <label>Search team or name<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <button type="button" onClick={()=>window.print()}>PRINT</button>
    </section>
    {teams&&shown.length===0&&<div className="panel empty">No issued tags found.</div>}
    {shown.map(team=><section key={team.teamId}>
      <h2>Team {team.teamId}</h2>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))',gap:'1rem'}}>{team.members.map(m=><article className="panel" key={m.id} style={{textAlign:'center'}}>
        {m.tag.url
          ?<div style={{background:'#fff',padding:8,lineHeight:0,display:'inline-block'}}><QRCode value={m.tag.url} size={128}/></div>
          :<p className="error">QR unavailable. Reissue this tag.</p>}
        <p><strong>{m.name}</strong></p>
      </article>)}</div>
    </section>)}
  </main>;
}
