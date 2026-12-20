import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {api} from '../api';
import {PixelTownGame} from './PixelTownGame';
import {Paged,ProgramPanel,ProgramTabs} from '../Program';

export function Quests(){
  const [quests,setQuests]=useState([]);
  const [focused,setFocused]=useState(null);
  const [proof,setProof]=useState(false);
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [view,setView]=useState('town');
  const title=useRef(null);
  const previous=useRef(null);
  const load=useCallback(()=>api('/api/quests').then(r=>setQuests(r.quests)).catch(e=>setNotice(e.message)),[]);
  useEffect(()=>{load();},[load]);

  // Quest details replace the map in the CRT, not in a viewport-sized modal.
  // Keep the town mounted so the player returns to the same tile.
  useLayoutEffect(()=>{
    if(focused){
      title.current.focus({preventScroll:true});
    }else if(previous.current){
      previous.current.focus();
      previous.current=null;
    }
  },[focused,proof]);
  function select(quest){
    if(focused)return;
    previous.current=document.activeElement;
    setNotice('');
    setFocused(quest);
  }
  function close(){
    if(proof)setProof(false);
    else setFocused(null);
  }
  async function submit(event){
    event.preventDefault();
    setBusy(true);
    setNotice('');
    try{
      const form=new FormData(event.currentTarget);
      form.set('taskId',focused.id);
      const result=await api('/api/quests/submit',{method:'POST',body:form});
      setNotice(result.message);
      setProof(false);
      setFocused(null);
      await load();
    }catch(error){setNotice(error.message);}
    finally{setBusy(false);}
  }
  const firstOpen=quests.findIndex(q=>q.submission?.status!=='approved');
  const states=quests.map((q,i)=>q.submission?.status==='approved'?'complete':
    q.submission?.status==='pending'?'pending':i>firstOpen?'locked':'current');
  const points=quests.reduce((sum,q)=>sum+(q.submission?.status==='approved'?q.points:0),0);
  const status=focused?.submission?.status;

  return <main className="shell quest-world program-fit">
    {notice&&<p className="notice" role="status">{notice}</p>}
    {focused&&<section className="quest-step" aria-labelledby="quest-title" onKeyDown={event=>{
      event.stopPropagation();
      if(event.key==='Escape'&&!busy)close();
    }}>
      <h1 id="quest-title" tabIndex={-1} ref={title}>{focused.title}</h1>
      <strong>{focused.category} · +{focused.points} XP</strong>
      <p>{focused.description}</p>
      {focused.submission?.review_note&&<p className="review-message"><strong>Volunteer:</strong> {focused.submission.review_note}</p>}
      {proof?<form onSubmit={submit}>
        {focused.proof_type==='image'
          ?<label className="proof-drop">Choose screenshot or photo<input name="proof" type="file" accept="image/jpeg,image/png,image/webp" required/><small>JPG, PNG, or WebP · maximum 2 MB</small></label>
          :<label>{focused.proof_type==='link'?'Proof URL':'Proof note'}<textarea name="proofText" required maxLength="500" placeholder={focused.proof_type==='link'?'https://…':'What did you complete?'}/></label>}
        <button disabled={busy}>{busy?'Uploading…':'Send to volunteer'}</button>
      </form>:status==='approved'?<p className="success">Quest cleared</p>:
        status==='pending'?<p className="notice">Proof under review</p>:
        <button onClick={()=>setProof(true)}>Start quest</button>}
      <button className="secondary" onClick={close} disabled={busy}>{proof?'Back to quest':'Back to town'}</button>
    </section>}
    <div hidden={!!focused} className="quest-town">
      <header>
        <div><h1>Quest town</h1></div>
        <div className="quest-score"><strong>{points} XP</strong><span>{states.filter(s=>s==='complete').length}/{quests.length} cleared</span></div>
      </header>
      {!quests.length&&!notice?<p role="status">Drawing the town…</p>:<>
        <ProgramTabs label="Quest views" value={view} onChange={setView}
          tabs={[{id:'town',label:'Town'},{id:'route',label:'Quest route'}]}/>
        <ProgramPanel id="town" className="quest-town-panel">
          <div hidden={view!=='town'} className="quest-town-stage">
            <PixelTownGame quests={quests.slice(0,6)} states={states.slice(0,6)} onInteract={select}/>
            <p className="program-caption">Walk with WASD or arrows, then press E at a highlighted keeper.</p>
          </div>
          {view==='route'&&<div className="quest-route" onKeyDown={event=>event.stopPropagation()}>
            <Paged label="Quest route" items={quests} listClass="quest-route-list" render={(quest,index)=>{
              const state=states[index];
              return <button key={quest.id} disabled={state==='locked'} onClick={()=>select(quest)} className={state}>
                <i>{state==='complete'?'✓':state==='pending'?'…':state==='locked'?'×':index+1}</i>
                <span><strong>{quest.title}</strong><small>{state==='locked'?'Clear the previous quest':state==='pending'?'Proof under review':state==='complete'?'Quest cleared':'Available now'}</small></span>
                <b>+{quest.points} XP</b>
              </button>;
            }}/>
          </div>}
        </ProgramPanel>
      </>}
    </div>
  </main>;
}
