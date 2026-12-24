import {useEffect,useState} from 'react';
import {api} from '../api';
import {useAuth} from '../auth';
import {BackButton} from '../BackButton';
import {Choice} from '../Choice';
import {Paged} from '../Program';
import '../operations.css';

const categories=['general','technical','food','accommodation','medical'];
const priorities=['medium','low','high','urgent'];
const audiences=[['all','Everyone'],['participants','Participants'],['volunteers','Volunteers']];

function when(value){
  return new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
}

function titleCase(value){
  return value?value.charAt(0).toUpperCase()+value.slice(1):'';
}

function Feed({paged,label,items,render}){
  if(paged)return <Paged label={label} className="operations-feed" listClass="review-list" items={items} render={render}/>;
  return <div className="operations-feed review-list" aria-label={label}>{items.map(item=>render(item))}</div>;
}

export function Operations({apiRoot='/api/operations',homePath='/',hideBack=false}) {
  const {user}=useAuth();
  const participant=user.role==='participant';
  const admin=user.role==='admin';
  const staff=!participant;
  const [pane,setPane]=useState('announcements');
  const [announcements,setAnnouncements]=useState([]);
  const [requests,setRequests]=useState([]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [error,setError]=useState('');

  const load=()=>Promise.all([api(`${apiRoot}/announcements`),api(`${apiRoot}/help`)]).then(([a,h])=>{
    setAnnouncements(a.announcements);
    setRequests(h.helpRequests);
  });

  useEffect(()=>{
    load().catch(e=>setError(e.message)).finally(()=>setLoading(false));
  },[]);

  async function ask(e){
    e.preventDefault();
    const form=e.currentTarget;
    setBusy(true);setError('');setMessage('');
    try{
      const result=await api(`${apiRoot}/help`,{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      setMessage(result.message||'Help request sent.');
      form.reset();
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  async function announce(e){
    e.preventDefault();
    const form=e.currentTarget;
    setBusy(true);setError('');setMessage('');
    try{
      const result=await api(`${apiRoot}/announcements`,{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      setMessage(result.message);
      form.reset();
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  async function resolve(id){
    setBusy(true);setError('');setMessage('');
    try{
      await api(`${apiRoot}/help/${id}/resolve`,{method:'PATCH',body:'{}'});
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  const helpLabel=participant?'Request help':'Help queue';

  return <main className={`shell operations-desk${staff?' volunteer-shell':''}`} data-pane={pane}>
    <header>
      {!hideBack&&<BackButton to={homePath}/>}
      <div>
        <h1>Radio and help desk</h1>
      </div>
    </header>

    {error&&<p className="error" role="alert">{error}</p>}
    {message&&<p className="notice" role="status">{message}</p>}

    <div className="operations-tabs" role="tablist" aria-label="Radio and help desk">
      <button type="button" className="operations-tab" role="tab" id="tab-announcements" aria-controls="pane-announcements" aria-selected={pane==='announcements'} onClick={()=>setPane('announcements')}>Announcements</button>
      <button type="button" className="operations-tab" role="tab" id="tab-help" aria-controls="pane-help" aria-selected={pane==='help'} onClick={()=>setPane('help')}>{helpLabel}</button>
    </div>

    <section className="operations-grid">
      <div className="operations-pane" data-pane="announcements" id="pane-announcements" role="tabpanel" aria-labelledby="tab-announcements">
        <h2>Announcements</h2>
        {loading?<p className="operations-empty" role="status">Tuning the radio…</p>
          :announcements.length===0?<p className="operations-empty">No announcements yet.</p>
          :<Feed paged={participant} label="Announcements" items={announcements} render={item=><article key={item.id}>
            <p className="operations-meta"><span>{titleCase(item.audience)}</span></p>
            <h3>{item.title}</h3>
            <p>{item.message}</p>
            <time dateTime={item.created_at}>{when(item.created_at)}</time>
          </article>}/>}

        {admin&&<form className="operations-form" onSubmit={announce}>
          <h2>Broadcast update</h2>
          <label>Title<input name="title" required maxLength="120"/></label>
          <label>Message<textarea name="message" required maxLength="1000" rows="3"/></label>
          <div className="operations-field">
            <label htmlFor="announce-audience">Audience</label>
            <Choice id="announce-audience" name="audience" options={audiences}/>
          </div>
          <button type="submit" disabled={busy}>{busy?'PUBLISHING…':'PUBLISH'}</button>
        </form>}
      </div>

      <div className="operations-pane" data-pane="help" id="pane-help" role="tabpanel" aria-labelledby="tab-help">
        {participant&&<form className="operations-form" onSubmit={ask}>
          <h2>Request help</h2>
          <div className="operations-fields">
            <div className="operations-field">
              <label htmlFor="help-category">Category</label>
              <Choice id="help-category" name="category" options={categories}/>
            </div>
            <div className="operations-field">
              <label htmlFor="help-priority">Priority</label>
              <Choice id="help-priority" name="priority" options={priorities}/>
            </div>
          </div>
          <label>What happened?<textarea name="description" required minLength="10" maxLength="1000" rows="3"/></label>
          <button type="submit" disabled={busy}>{busy?'SENDING…':'SEND TO HELP DESK'}</button>
        </form>}

        <h2>{participant?'My requests':'Help queue'}</h2>
        {loading?<p className="operations-empty" role="status">Loading requests…</p>
          :requests.length===0?<p className="operations-empty">{participant?'No help requests yet.':'The help queue is empty.'}</p>
          :<Feed paged={participant} label={participant?'My requests':'Help queue'} items={requests} render={item=><article key={item.id}>
            <p className="operations-meta"><span className={`operations-priority is-${item.priority}`}>{titleCase(item.priority)}</span><span>{titleCase(item.category)}</span><span className="operations-status">{item.status}</span></p>
            <h3>{item.participants?.name||'Your request'}</h3>
            <p>{item.description}</p>
            {user.role!=='participant'&&item.status==='pending'&&<button type="button" disabled={busy} onClick={()=>resolve(item.id)}>MARK RESOLVED</button>}
          </article>}/>}
      </div>
    </section>
  </main>;
}
