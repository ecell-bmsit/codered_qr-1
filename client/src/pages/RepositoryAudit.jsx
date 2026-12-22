import {useEffect,useMemo,useState} from 'react';
import {api} from '../api';
import {BackButton} from '../BackButton';

export function RepositoryAudit(){
  const [data,setData]=useState(null);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [error,setError]=useState('');
  const load=()=>{setError('');return api('/api/admin/repositories').then(setData).catch(e=>setError(e.message));};
  const [open,setOpen]=useState(null);
  const [checks,setChecks]=useState({});
  useEffect(()=>{load();api('/api/admin/settings/submissions').then(r=>setOpen(r.submissionsOpen)).catch(e=>setError(e.message));},[]);
  async function toggle(){const next=!open;if(!window.confirm(next?'Open repository submissions for team leaders?':'Lock repository submissions?'))return;try{const r=await api('/api/admin/settings/submissions',{method:'PUT',body:JSON.stringify({open:next})});setOpen(r.submissionsOpen);}catch(e){setError(e.message);}}
  async function check(url){setChecks(c=>({...c,[url]:{loading:true}}));try{const r=await api('/api/admin/repositories/check',{method:'POST',body:JSON.stringify({url})});setChecks(c=>({...c,[url]:r}));}catch(e){setChecks(c=>({...c,[url]:{ok:false,message:e.message}}));}}
  const checkAll=async()=>{for(const team of shown)for(const url of team.repositoryLinks)await check(url);};
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return (data?.teams||[]).filter(team=>(status==='all'||team.status===status)&&(!needle||`${team.teamId} ${team.members.map(member=>`${member.name} ${member.email}`).join(' ')}`.toLowerCase().includes(needle)));
  },[data,query,status]);
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/"/>
      <div className="admin-page-head">
        <h1>Repository audit</h1>
        <button className="secondary compact" type="button" onClick={load}>Refresh</button>
      </div>
    </header>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="panel" aria-label="Submission window">
      <p>Submissions are <strong>{open===null?'…':open?'OPEN':'LOCKED'}</strong>. Only team leaders can submit, and the link applies to the whole team.</p>
      <button type="button" onClick={toggle} disabled={open===null}>{open?'Lock submissions':'Open submissions'}</button>
      <button className="secondary compact" type="button" onClick={checkAll}>Check all shown on GitHub</button>
    </section>
    {data&&<section className="stats admin-stats">
      <div><strong>{data.stats.total}</strong><span>Teams</span></div>
      <div><strong>{data.stats.submitted}</strong><span>Submitted</span></div>
      <div><strong>{data.stats.pending}</strong><span>Pending</span></div>
      <div><strong>{data.stats.conflicts}</strong><span>Conflicts</span></div>
    </section>}
    <section className="audit-tools">
      <label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Team, participant, or email"/></label>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option><option value="conflict">Conflicts</option><option value="pending">Pending</option><option value="submitted">Submitted</option></select></label>
    </section>
    {!data&&!error&&<section className="panel" aria-busy="true">Loading submissions…</section>}
    {data&&shown.length===0&&<section className="panel empty">No teams match these filters.</section>}
    <div className="review-list">{shown.map(team=><article className={`panel repo-audit ${team.status}`} key={team.teamId}>
      <div className="repo-heading">
        <div>
          <h2>{team.teamId}</h2>
          <p className="repo-status">{team.status} · Leader: {team.leader||'not set'}</p>
        </div>
        <span className="badge">{team.members.length} member{team.members.length===1?'':'s'}</span>
      </div>
      {team.status==='submitted'&&<><a className="repo-link" href={team.repository} target="_blank" rel="noreferrer">{team.repository} ↗</a>{(url=>{const c=checks[url];return <div className="repo-check"><button className="secondary compact" type="button" disabled={c?.loading} onClick={()=>check(url)}>{c?.loading?'Checking…':'Check on GitHub'}</button>{c&&!c.loading&&(c.ok?<span> ✓ Public{c.archived?' · archived':''} · last push {c.pushedAt?new Date(c.pushedAt).toLocaleString():'never'} · ★{c.stars}</span>:<span className="error"> ✗ {c.message}</span>)}</div>;})(team.repository)}</>}
      {team.status==='pending'&&<p className="muted">No team member has submitted a repository.</p>}
      {team.status==='conflict'&&<div className="conflict"><strong>Different repository links were submitted:</strong>{team.repositoryLinks.map(link=><div key={link}><a href={link} target="_blank" rel="noreferrer">{link}</a>{(url=>{const c=checks[url];return <div className="repo-check"><button className="secondary compact" type="button" disabled={c?.loading} onClick={()=>check(url)}>{c?.loading?'Checking…':'Check on GitHub'}</button>{c&&!c.loading&&(c.ok?<span> ✓ Public{c.archived?' · archived':''} · last push {c.pushedAt?new Date(c.pushedAt).toLocaleString():'never'} · ★{c.stars}</span>:<span className="error"> ✗ {c.message}</span>)}</div>;})(link)}</div>)}</div>}
      <details><summary>Team members</summary><ul>{team.members.map(member=><li key={member.id}>{member.name}{member.isLeader?' (leader)':''} · {member.participantId} · {member.email}</li>)}</ul></details>
    </article>)}</div>
  </main>;
}
