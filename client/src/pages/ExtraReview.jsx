import {useEffect,useRef} from 'react';
import {canReturn,remaining} from '../resourceGroups';

export function ExtraReview({resource,busy,error,onConfirm,onCancel}){
  const dialog=useRef(null);
  const left=remaining(resource);
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);

  return <dialog className="badge-review" ref={dialog} aria-labelledby="extra-name"
    onCancel={event=>{event.preventDefault();if(!busy)onCancel();}}>
    <p>Confirm this extra before continuing.</p>
    <h2 id="extra-name">+1 {resource.name}</h2>
    <p>For one person who is not registered. No badge is needed.</p>
    <p><strong>{left}</strong> of {resource.total_quantity} left</p>
    {canReturn(resource)&&<p>Extras are not linked to a person, so this item cannot be returned in the portal.</p>}
    {left===0&&<p role="alert" className="error">This item is out of stock.</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="badge-decisions">
      <button type="button" disabled={busy||left===0} onClick={onConfirm}>Confirm +1</button>
      <button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel</button>
    </div>
    <small role="status">{busy?'Saving…':'Cancel goes back without saving.'}</small>
  </dialog>;
}
