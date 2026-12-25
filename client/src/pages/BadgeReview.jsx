import {useEffect,useRef} from 'react';

export function BadgeReview({participant,number,resource,busy,error,onRevoke,onAccept,onReturn,blocked}){
  const dialog=useRef(null);
  const name=participant.name?.trim();
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);

  return <dialog className="badge-review" ref={dialog} aria-labelledby="badge-name"
    onCancel={event=>{event.preventDefault();if(!busy)onRevoke();}}>
    <p>Confirm this badge before continuing.</p>
    <h2 id="badge-name">{name||'Name unavailable'}</h2>
    <p>{[number,participant.participantId,participant.teamId&&`Team ${participant.teamId}`].filter(Boolean).join(' / ')}</p>
    {resource&&<p><strong>{resource.name}</strong> · {(resource.team_scoped?(resource.active_quantity??resource.claim_count):resource.claim_count)}/{resource.claim_limit} claimed{resource.team_scoped?' by team':''}</p>}
    {blocked&&<p role="alert" className="error">{blocked}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="badge-decisions">
      {onAccept&&<button type="button" disabled={busy||!!blocked} onClick={onAccept}>{resource?'Accept & issue':'Accept'}</button>}
      {onReturn&&<button type="button" disabled={busy||!!blocked} onClick={onReturn}>Return item</button>}
      <button type="button" className="secondary" disabled={busy} onClick={onRevoke}>Revoke</button>
    </div>
    <small role="status">{busy?'Saving…':'Revoke skips this scan without saving.'}</small>
  </dialog>;
}
