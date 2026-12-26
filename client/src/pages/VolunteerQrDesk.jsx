import {useEffect,useState} from 'react';
import {useLocation,useNavigate,useParams} from 'react-router-dom';
import {useInventory,useInventoryAction} from '../useInventory';
import {peekDesk,rememberDesk} from '../deskCache';
import {BackButton} from '../BackButton';
import {CategoryHub,DayHub,dayItems,dayTitle,foodGroup,sectionGroup} from '../InventoryHub';
import {canReturn,remaining,sectionTitle} from '../resourceGroups';

export function VolunteerQrDesk(){
  const {number}=useParams();
  return <ParticipantDesk key={number} number={number}/>;
}

function ParticipantDesk({number}){
  const navigate=useNavigate();
  const location=useLocation();
  const rest=location.pathname.replace(`/volunteer/badge/${number}`,'').replace(/^\//,'').split('/').filter(Boolean);
  const section=rest[0];
  const day=section==='food'?rest[1]:undefined;
  const {data:fresh,refresh,error:loadError}=useInventory(`/api/qr/${encodeURIComponent(number)}/desk`);
  const data=fresh||peekDesk(number);
  const {submit}=useInventoryAction();
  const [busy,setBusy]=useState('');
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{if(fresh)rememberDesk(number,fresh);},[fresh,number]);

  async function act(resource,action){
    if(loadError||!confirm(`${action==='claim'?'Issue':'Return'} ${resource.name} ${action==='claim'?'to':'from'} ${data.participant.name}?`))return;
    setBusy(`${resource.id}:${action}`);
    setError('');
    setMessage('');
    try{
      const result=await submit(`/api/qr/${encodeURIComponent(number)}/action`,{resourceId:resource.id,action});
      setMessage(result.message);
    }catch(e){setError(e.message);}
    finally{await refresh();setBusy('');}
  }

  if(!data)return <main className="center"><section className="panel"><h1>{loadError||'Reading participant badge…'}</h1><BackButton to="/"/></section></main>;

  const base=`/volunteer/badge/${number}`;
  const food=foodGroup(data.resources);
  const viewingFoodDays=section==='food'&&!day;
  const viewingFoodDay=Boolean(day);
  const viewingSection=Boolean(section)&&section!=='food';
  const group=viewingSection?sectionGroup(data.resources,section):null;
  const items=viewingFoodDay?dayItems(data.resources,day):viewingSection?(group?.items||[]):null;
  const title=viewingFoodDay?dayTitle(day):viewingFoodDays?'Food':viewingSection?(group?.title||sectionTitle(section)):data.participant.name;
  const backTo=viewingFoodDay?`${base}/food`:viewingFoodDays||viewingSection?base:'/';

  return <main className="shell volunteer-shell nfc-desk">
    <header>
      <BackButton to={backTo}/>
      <button type="button" disabled={!!busy} onClick={()=>navigate("/",{state:{scanNext:true}})}>Scan next badge</button>
      <div className="nfc-identity">
        <h1>{title}</h1>
        <p>{data.participant.name} · {data.participant.participantId} · {data.participant.teamId||'No team'} · {number}</p>
      </div>
    </header>
    {message&&<p className="notice success" role="status">{message}</p>}
    {loadError&&<p className="notice error" role="alert">{loadError}</p>}
    {error&&<p className="notice error" role="alert">{error}</p>}
    {!section&&!day&&<>
      <p>Choose a section for this participant. Food opens days, then that day’s meals.</p>
      <CategoryHub
        resources={data.resources}
        empty="No inventory items yet. An admin can add food, coffee, sleeping bags, and other resources."
        hrefFor={item=>item.key==='food'?`${base}/food`:`${base}/${item.key}`}
      />
    </>}
    {viewingFoodDays&&<DayHub days={food?.days} hrefFor={value=>`${base}/food/${value}`}/>}
    {items&&<div className="inv-grid">{items.map(resource=>{
      const returnable=canReturn(resource);
      return <article className="inv-tile" key={resource.id}>
      <h2>{resource.name}</h2>
      <p className="inv-meta">{remaining(resource)} remaining · {resource.claim_count}/{resource.claim_limit} claims{resource.team_scoped?' · team item':''}</p>
      {resource.blocked_reason&&<p className="error">{resource.blocked_reason}</p>}
      <div className={`resource-actions${returnable?'':' is-issue-only'}`}>
        <button type="button" disabled={Boolean(loadError||busy)||!resource.can_issue} onClick={()=>act(resource,'claim')} aria-label={`Issue ${resource.name}`}>
          {busy===`${resource.id}:claim`?'WORKING…':'ISSUE'}
        </button>
        {returnable&&<button type="button" className="secondary" disabled={Boolean(loadError||busy)||!resource.can_return} onClick={()=>act(resource,'return')} aria-label={`Return ${resource.name}`}>
          {busy===`${resource.id}:return`?'WORKING…':'RETURN'}
        </button>}
      </div>
    </article>;
    })}</div>}
    {items&&items.length===0&&<p className="empty">No items on this page.</p>}
  </main>;
}
