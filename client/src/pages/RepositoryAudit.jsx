import {useEffect,useMemo,useState} from 'react';
import {api} from '../api';
import {BackButton} from '../BackButton';

function RepositoryCheck({url,result,bulkChecking,onCheck}){
  return <div className="repo-check">
    <button className="secondary compact" type="button" disabled={bulkChecking||result?.loading} onClick={()=>onCheck(url)}>
      {result?.loading?'Checking…':'Check on GitHub'}
    </button>
    {result&&!result.loading&&(result.ok
      ?<span>✓ Public{result.archived?' · archived':''} · last push {result.pushedAt?new Date(result.pushedAt).toLocaleString():'never'} · ★{result.stars}</span>
      :<span className="error">✗ {result.message}</span>)}
  </div>;
}

export function RepositoryAudit(){
  const [data,setData]=useState(null);
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [error,setError]=useState('');
  const [settings,setSettings]=useState(null);
  const [settingsError,setSettingsError]=useState('');
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [checks,setChecks]=useState({});
  const [bulkChecking,setBulkChecking]=useState(false);
  const [bulkStatus,setBulkStatus]=useState('');
  const open=settings?.submissionsOpen;

  async function load(){
    setLoading(true);
    setError('');
    setSettingsError('');
    await Promise.all([
      api('/api/admin/repositories').then(setData).catch(e=>setError(e.message)),
      api('/api/admin/settings/submissions').then(setSettings).catch(e=>{
        setSettings(null);
        setSettingsError(e.message);
      }),
    ]);
    setLoading(false);
  }
  useEffect(()=>{load();},[]);

  async function toggle(){
    if(!settings?.canEdit||loading||saving)return;
    const next=!open;
    if(!window.confirm(next?'Open repository submissions for team leaders?':'Lock repository submissions?'))return;
    setSaving(true);
    setSettingsError('');
    try{
      setSettings(await api('/api/admin/settings/submissions',{method:'PUT',body:JSON.stringify({open:next})}));
    }catch(e){
      setSettings(null);
      setSettingsError(e.message);
    }finally{
      setSaving(false);
    }
  }
  async function check(url){
    setChecks(current=>({...current,[url]:{loading:true}}));
    let result;
    try{
      result=await api('/api/admin/repositories/check',{method:'POST',body:JSON.stringify({url})});
    }catch(e){
      result={ok:false,temporary:true,message:e.message};
    }
    setChecks(current=>({...current,[url]:result}));
    return result;
  }
  const shown=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return (data?.teams||[]).filter(team=>(status==='all'||team.status===status)&&(!needle||`${team.teamId} ${team.members.map(member=>`${member.name} ${member.email}`).join(' ')}`.toLowerCase().includes(needle)));
  },[data,query,status]);
  const shownLinks=[...new Set(shown.flatMap(team=>team.repositoryLinks))];
  const checking=Object.values(checks).some(result=>result.loading);

  async function checkAll(){
    if(bulkChecking||checking||!shownLinks.length)return;
    const remaining=shownLinks.filter(url=>!checks[url]||checks[url].temporary);
    const pending=remaining.length?remaining:shownLinks;
    setBulkChecking(true);
    try{
      for(const [index,url] of pending.entries()){
        setBulkStatus(`Checking ${index+1} of ${pending.length} on GitHub…`);
        const result=await check(url);
        if(result.temporary){
          setBulkStatus(`Stopped after ${index} of ${pending.length} checks. ${result.message}`);
          return;
        }
      }
      setBulkStatus(`Finished checking ${pending.length} repositories.`);
    }finally{setBulkChecking(false);}
  }

  return <main className="shell volunteer-shell">
    <header>
      <BackButton to="/"/>
      <div className="admin-page-head">
        <h1>Repository audit</h1>
        <button className="secondary compact" type="button" onClick={load} disabled={loading||saving}>Refresh</button>
      </div>
    </header>
    {error&&<p className="error" role="alert">{error}</p>}
    <section className="panel" aria-label="Submission window">
      <p>Submissions are <strong>{settings?open?'OPEN':'LOCKED':loading?'LOADING':'UNKNOWN'}</strong>. Only team leaders can submit, and the link applies to the whole team.</p>
      {(settingsError||settings?.message)&&<p className="error" role="alert">{settingsError||settings.message}</p>}
      <div className="repo-window-actions">
        <button type="button" onClick={toggle} disabled={!settings?.canEdit||loading||saving}>
          {saving?'Saving…':open?'Lock submissions':'Open submissions'}
        </button>
        <button className="secondary compact" type="button" onClick={checkAll} disabled={bulkChecking||checking||!shownLinks.length}>Check all shown on GitHub</button>
      </div>
      {bulkStatus&&<p role="status">{bulkStatus}</p>}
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
      {team.status==='submitted'&&<div className="repo-actions">
        <a className="repo-link" href={team.repository} target="_blank" rel="noreferrer">{team.repository} ↗</a>
        <RepositoryCheck url={team.repository} result={checks[team.repository]} bulkChecking={bulkChecking} onCheck={check}/>
      </div>}
      {team.status==='pending'&&<p className="muted">No team member has submitted a repository.</p>}
      {team.status==='conflict'&&<div className="conflict">
        <strong>Different repository links were submitted:</strong>
        {team.repositoryLinks.map(link=><div key={link}>
          <a href={link} target="_blank" rel="noreferrer">{link}</a>
          <RepositoryCheck url={link} result={checks[link]} bulkChecking={bulkChecking} onCheck={check}/>
        </div>)}
      </div>}
      <details><summary>Team members</summary><ul>{team.members.map(member=><li key={member.id}>{member.name}{member.isLeader?' (leader)':''} · {member.participantId} · {member.email}</li>)}</ul></details>
    </article>)}</div>
  </main>;
}
