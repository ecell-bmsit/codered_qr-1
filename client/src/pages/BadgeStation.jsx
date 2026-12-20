import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import QRCode from 'react-qr-code';
import {api,ApiError} from '../api';

const QUEUE_KEY='codered:badge-write-queue';
const hasNfc=()=>typeof window!=='undefined'&&'NDEFReader' in window;
const STATE_LABEL={not_issued:'NOT ISSUED',issued:'ISSUED',written:'WRITTEN',syncing:'WRITTEN · SYNCING'};

function readQueue(){try{return JSON.parse(localStorage.getItem(QUEUE_KEY))||[];}catch{return [];}}
function saveQueue(queue){localStorage.setItem(QUEUE_KEY,JSON.stringify(queue));}
function urlFromMessage(message){
  for(const record of message?.records||[]){
    if(record.recordType==='url'||record.recordType==='absolute-url')return new TextDecoder(record.encoding||'utf-8').decode(record.data);
  }
  return null;
}
const isBadgeLink=url=>/\/nfc\/t\/[A-Za-z0-9_-]{32}\/?$/.test(url||'');
const memberState=member=>member.syncing?'syncing':member.tag?.state||'not_issued';
const isWritten=member=>['written','syncing'].includes(memberState(member));
const teamProgress=team=>team.members.filter(isWritten).length;

function useFeedback(){
  const audio=useRef(null);
  const prime=()=>{try{audio.current||=new AudioContext();}catch{}};
  const beep=useCallback((ok)=>{
    navigator.vibrate?.(ok?120:[80,60,80]);
    const ctx=audio.current;if(!ctx)return;
    const osc=ctx.createOscillator();const gain=ctx.createGain();
    osc.frequency.value=ok?880:220;gain.gain.value=0.15;
    osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+(ok?0.15:0.35));
  },[]);
  return {prime,beep};
}

export function BadgeStation(){
  const [station,setStation]=useState(null);
  const [loadError,setLoadError]=useState('');
  const [teamId,setTeamId]=useState(null);
  const [filter,setFilter]=useState('unfinished');
  const [query,setQuery]=useState('');
  const [scanning,setScanning]=useState(false);
  const [mode,setMode]=useState('idle');
  const [target,setTarget]=useState(null);
  const [phase,setPhase]=useState('idle');
  const [notice,setNotice]=useState('');
  const [overwriteOwner,setOverwriteOwner]=useState(null);
  const [identified,setIdentified]=useState(null);
  const [queueSize,setQueueSize]=useState(readQueue().length);
  const reader=useRef(null);
  const writeAbort=useRef(null);
  const verifyTimer=useRef(null);
  const handler=useRef(()=>{});
  const overwritten=useRef(null);
  const {prime,beep}=useFeedback();

  const load=useCallback(async()=>{try{setStation(await api('/api/badges/station'));setLoadError('');}catch(e){setLoadError(e.message);}},[]);
  useEffect(()=>{load();},[load]);

  const updateMember=useCallback((participantId,change)=>setStation(current=>current&&{...current,teams:current.teams.map(team=>({...team,members:team.members.map(m=>m.id===participantId?{...m,...change(m)}:m)}))}),[]);

  const flushQueue=useCallback(async()=>{
    let queue=readQueue();
    for(const item of [...queue]){
      try{
        const result=await api(`/api/badges/${item.tagId}/written`,{method:'POST',body:JSON.stringify({requestId:item.requestId})});
        updateMember(item.participantId,m=>({syncing:false,tag:{...m.tag,state:'written',writtenAt:result.writtenAt,writeCount:result.writeCount}}));
        queue=queue.filter(q=>q.requestId!==item.requestId);
      }catch(e){
        if(e instanceof ApiError&&e.status!==0&&e.status!==401&&e.status<500){
          queue=queue.filter(q=>q.requestId!==item.requestId);
          updateMember(item.participantId,()=>({syncing:false}));
          setNotice(`${item.name}: ${e.message}`);
        }
      }
    }
    saveQueue(queue);setQueueSize(queue.length);
  },[updateMember]);
  useEffect(()=>{
    flushQueue();
    const timer=setInterval(flushQueue,15000);
    window.addEventListener('online',flushQueue);
    return ()=>{clearInterval(timer);window.removeEventListener('online',flushQueue);};
  },[flushQueue]);

  const promptKey=target?`${target.member.id}`:phase==='team-complete'?'complete':'';
  useEffect(()=>{if(promptKey)window.scrollTo({top:0,behavior:'smooth'});},[promptKey]);

  useEffect(()=>()=>{writeAbort.current?.abort();reader.current?.abort?.abort();clearTimeout(verifyTimer.current);},[]);

  const teams=station?.teams||[];
  const team=teams.find(t=>t.teamId===teamId)||null;
  const shownTeams=useMemo(()=>{
    const needle=query.trim().toLowerCase();
    return teams.filter(t=>{
      const done=teamProgress(t)===t.members.length;
      if(filter==='unfinished'&&done)return false;
      if(filter==='finished'&&!done)return false;
      return !needle||`${t.teamId} ${t.members.map(m=>`${m.name} ${m.participantId}`).join(' ')}`.toLowerCase().includes(needle);
    });
  },[teams,filter,query]);
  const writtenTotal=teams.reduce((sum,t)=>sum+teamProgress(t),0);
  const memberTotal=teams.reduce((sum,t)=>sum+t.members.length,0);

  function recordWritten(member,tag){
    const item={tagId:tag.id,requestId:crypto.randomUUID(),participantId:member.id,name:member.name};
    const queue=[...readQueue(),item];saveQueue(queue);setQueueSize(queue.length);
    updateMember(member.id,()=>({syncing:true,tag:{...tag,state:'written'}}));
    flushQueue();
  }

  function nextMember(afterId){
    const current=teams.find(t=>t.members.some(m=>m.id===afterId));
    return current?.members.find(m=>m.id!==afterId&&!isWritten(m))||null;
  }

  async function arm(member,{reissue=false}={}){
    clearTimeout(verifyTimer.current);writeAbort.current?.abort();overwritten.current=null;
    setOverwriteOwner(null);setNotice('');setMode('write');setPhase('preparing');setTarget({member,tag:null});
    try{
      let tag;
      if(reissue){
        const result=await api(`/api/badges/${member.tag.id}/reissue`,{method:'POST'});
        tag=result.tag;setNotice(result.message);
      }else tag=(await api('/api/badges/issue',{method:'POST',body:JSON.stringify({participantId:member.id})})).tag;
      updateMember(member.id,()=>({tag:{...tag,url:undefined},syncing:false}));
      setTarget({member,tag});setPhase('waiting');
    }catch(e){setPhase('error');setNotice(e.message);}
  }

  function succeed(member,tag){
    clearTimeout(verifyTimer.current);
    beep(true);setPhase('success');recordWritten(member,tag);
    const previous=overwritten.current;overwritten.current=null;
    if(previous){
      updateMember(previous.id,m=>({tag:m.tag&&{...m.tag,state:'issued',writtenAt:null}}));
      api(`/api/badges/${previous.tagId}/overwritten`,{method:'POST'}).catch(e=>setNotice(`${previous.name} still shows as written: ${e.message}`));
    }
    setTimeout(()=>{
      const next=nextMember(member.id);
      if(next)arm(next);
      else{setPhase('team-complete');setTarget(null);}
    },1200);
  }
  function fail(message){beep(false);setPhase('error');setNotice(message);}

  async function writeTag({blank=false}={}){
    const {member,tag}=target;
    setPhase('writing');setOverwriteOwner(null);
    const controller=new AbortController();writeAbort.current=controller;
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      await reader.current.ndef.write({records:[{recordType:'url',data:tag.url}]},{overwrite:true,signal:controller.signal});
    }catch(e){
      clearTimeout(timeout);
      if(e.name==='AbortError')return fail('Timed out waiting for the tag. Tap Try again and hold the tag still.');
      if(e.name==='NotAllowedError')return fail('NFC permission was denied. Allow NFC for this site in Chrome settings.');
      return fail(`Write failed: ${e.message||e.name}. Hold the tag still, or use another tag if it is read-only.`);
    }
    clearTimeout(timeout);
    if(blank)return succeed(member,tag);
    setPhase('verifying');
    verifyTimer.current=setTimeout(()=>setNotice('Lift the tag away and tap it again to verify.'),2500);
  }

  async function identify(url){
    if(!url)return setIdentified({message:'This tag is blank or holds no link.'});
    try{const result=await api(`/api/badges/resolve?url=${encodeURIComponent(url)}`);setIdentified({...result,url});}
    catch(e){setIdentified({message:e.message,url});}
  }

  handler.current=async(event)=>{
    const url=urlFromMessage(event.message);
    if(mode==='identify')return identify(url);
    if(mode!=='write'||!target?.tag)return;
    if(phase==='verifying'){
      if(url===target.tag.url)return succeed(target.member,target.tag);
      return fail('The tag does not contain the expected link after writing. Try again or use another tag.');
    }
    if(phase!=='waiting')return;
    if(!event.message?.records?.length)return writeTag({blank:true});
    if(url===target.tag.url)return succeed(target.member,target.tag);
    if(isBadgeLink(url)){
      try{
        const owner=await api(`/api/badges/resolve?url=${encodeURIComponent(url)}`);
        if(owner.match&&owner.participant&&owner.participant.id!==target.member.id&&['issued','written'].includes(owner.tag.state)){
          overwritten.current={...owner.participant,tagId:owner.tag.id};
          setOverwriteOwner(owner.participant);setPhase('confirm-overwrite');return;
        }
      }catch(e){return fail(`Could not check who owns this tag: ${e.message}`);}
    }
    writeTag();
  };

  async function startStation(){
    prime();
    try{
      const ndef=new window.NDEFReader();
      const abort=new AbortController();
      await ndef.scan({signal:abort.signal});
      ndef.onreading=event=>handler.current(event);
      ndef.onreadingerror=()=>setNotice('Could not read that tag. Hold it flat against the back of the phone, or try another tag.');
      reader.current={ndef,abort};setScanning(true);setNotice('');
    }catch(e){setNotice(e.name==='NotAllowedError'?'NFC permission was denied. Allow NFC for this site in Chrome settings, then start again.':`NFC could not start: ${e.message}. Check that NFC is switched on in Android settings.`);}
  }

  function closePrompt(){clearTimeout(verifyTimer.current);writeAbort.current?.abort();overwritten.current=null;setMode('idle');setPhase('idle');setTarget(null);setOverwriteOwner(null);setNotice('');}
  function openTeam(id){closePrompt();setTeamId(id);}
  function nextTeam(){
    const index=teams.findIndex(t=>t.teamId===teamId);
    const next=[...teams.slice(index+1),...teams.slice(0,index)].find(t=>teamProgress(t)<t.members.length);
    closePrompt();setTeamId(next?.teamId||null);
    if(next){const member=next.members.find(m=>!isWritten(m));if(member)arm(member);}
  }
  function confirmReissue(member){if(confirm(`Mark ${member.name}'s current tag as lost? Their old tag will stop working and a new link will be created.`))arm(member,{reissue:true});}
  async function copy(url){try{await navigator.clipboard.writeText(url);setNotice('Link copied.');}catch{setNotice('Select the link and copy it manually.');}}

  if(!station)return <main className="center"><section className="panel"><p className="eyebrow">BADGE WRITING STATION</p><h1>{loadError||'Loading teams…'}</h1>{loadError&&<button onClick={load}>RETRY</button>}<Link to="/">Back to dashboard</Link></section></main>;

  return <main className="shell badge-station">
    <header>
      <div><p className="eyebrow">BADGE WRITING STATION</p><h1>{writtenTotal} / {memberTotal} written</h1></div>
      <div className="header-actions">
        {queueSize>0&&<span className="badge-sync">{queueSize} waiting to sync</span>}
        <Link to="/">Dashboard</Link>
      </div>
    </header>

    {!hasNfc()&&<p className="notice">This browser cannot write NFC tags. Use Chrome on an Android phone with NFC switched on. You can still copy each link or show its QR and write it with another app.</p>}
    {hasNfc()&&!scanning&&<section className="panel station-start"><h2>Start the station</h2><p>Allow NFC once. The phone then reads and writes tags while this page stays open.</p><button onClick={startStation}>START STATION</button></section>}
    {scanning&&<div className="station-modes">
      <button className={mode==='identify'?'':'secondary'} onClick={()=>{closePrompt();setIdentified(null);setMode(mode==='identify'?'idle':'identify');}}>{mode==='identify'?'STOP CHECKING':'WHOSE TAG IS THIS?'}</button>
    </div>}
    {mode==='identify'&&<section className="panel identify-panel" aria-live="polite">
      <h2>Hold any tag to the phone</h2>
      {identified&&(identified.match&&identified.participant
        ?<div className={`identified state-${identified.tag.state}`}><strong>{identified.participant.name}</strong><span>{identified.participant.participantId} · {identified.participant.teamId}</span><span>Tag {STATE_LABEL[identified.tag.state]||identified.tag.state.toUpperCase()}{identified.sameHost===false?' · points at a different website':''}</span></div>
        :<p className="notice">{identified.message||'This is not a CodeRed badge.'}</p>)}
    </section>}

    {target&&<WritePrompt target={target} phase={phase} notice={notice} overwriteOwner={overwriteOwner} onOverwrite={writeTag} onRetry={()=>arm(target.member)} onClose={closePrompt} onCopy={copy} onManual={()=>succeed(target.member,target.tag)} scanning={scanning}/>}
    {phase==='team-complete'&&<section className="panel team-complete" role="status"><h2>Team complete – bag these tags</h2><p>Put this team's tags in their envelope before starting the next team.</p><div className="resource-actions"><button onClick={nextTeam}>NEXT TEAM</button><button className="secondary" onClick={closePrompt}>STAY HERE</button></div></section>}
    {!target&&phase!=='team-complete'&&notice&&<p className="notice" role="status">{notice}</p>}

    {team
      ?<TeamView team={team} activeId={target?.member.id} onBack={()=>openTeam(null)} onWrite={m=>arm(m)} onReissue={confirmReissue} canWrite={scanning||!hasNfc()}/>
      :<section>
        <div className="station-filters">
          <label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Team, member or CR- ID"/></label>
          <label>Show<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="unfinished">Not finished</option><option value="finished">Finished</option><option value="all">All teams</option></select></label>
        </div>
        {shownTeams.length===0?<p className="panel empty">No teams match.</p>:<div className="team-list">{shownTeams.map(t=>{const done=teamProgress(t);return <button key={t.teamId} className={`team-row${done===t.members.length?' done':''}`} onClick={()=>openTeam(t.teamId)}><strong>{t.teamId}</strong><span>{done} / {t.members.length}</span></button>;})}</div>}
      </section>}
  </main>;
}

function WritePrompt({target,phase,notice,overwriteOwner,onOverwrite,onRetry,onClose,onCopy,onManual,scanning}){
  const {member,tag}=target;
  const headline={preparing:'Preparing link…',waiting:hasNfc()?'Hold a tag to the phone':'Write this link with an NFC app, then check it',writing:'Writing… keep the tag still',verifying:'Verifying…','confirm-overwrite':'This tag belongs to someone else',success:'Written',error:'Not written'}[phase]||'';
  return <section className={`panel write-prompt phase-${phase}`} aria-live="assertive">
    <p className="eyebrow">{headline}</p>
    <h2>{member.name}</h2>
    <p className="write-meta">{member.participantId} · {member.teamId}{member.teamRole==='leader'?' · Leader':''}</p>
    {phase==='confirm-overwrite'&&overwriteOwner&&<p className="error">This tag is currently {overwriteOwner.name}'s ({overwriteOwner.participantId}, {overwriteOwner.teamId}). Overwriting it means {overwriteOwner.name}'s badge needs rewriting later.</p>}
    {notice&&phase!=='success'&&<p className={phase==='error'?'error':'notice'} role="status">{notice}</p>}
    {tag?.url&&(!hasNfc()||!scanning)&&<div className="manual-write"><div className="qr"><QRCode value={tag.url} size={170}/></div><label>Badge link<input readOnly value={tag.url} onFocus={e=>e.target.select()}/></label><div className="resource-actions"><button className="secondary" onClick={()=>onCopy(tag.url)}>COPY LINK</button><button onClick={onManual}>MARK WRITTEN (CHECKED)</button></div></div>}
    <div className="resource-actions">
      {phase==='confirm-overwrite'&&<button onClick={onOverwrite}>OVERWRITE TAG</button>}
      {phase==='error'&&<button onClick={onRetry}>TRY AGAIN</button>}
      <button className="secondary" onClick={onClose}>{phase==='success'?'CLOSE':'CANCEL'}</button>
    </div>
  </section>;
}

function TeamView({team,activeId,onBack,onWrite,onReissue,canWrite}){
  const done=teamProgress(team);
  return <section>
    <div className="section-heading"><div><p className="eyebrow">TEAM · {done} / {team.members.length} WRITTEN</p><h2>{team.teamId}</h2></div><button className="secondary compact" onClick={onBack}>ALL TEAMS</button></div>
    <div className="member-list">{team.members.map(m=>{const state=memberState(m);return <article key={m.id} className={`panel member-row state-${state}${m.id===activeId?' active':''}`}>
      <div><strong>{m.name}</strong><small>{m.participantId}{m.teamRole==='leader'?' · Leader':''}</small></div>
      <span className="state-chip">{STATE_LABEL[state]}</span>
      <div className="member-actions">
        <button disabled={!canWrite} onClick={()=>onWrite(m)}>{isWritten(m)?'REWRITE':'WRITE'}</button>
        {m.tag&&<button className="secondary" onClick={()=>onReissue(m)}>LOST · REISSUE</button>}
      </div>
    </article>;})}</div>
  </section>;
}
