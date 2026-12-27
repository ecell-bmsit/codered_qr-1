import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {api} from '../api';
import {BackButton} from '../BackButton';
import {downloadCsv} from '../downloadCsv';
import {UnlinkVolunteerQr,VolunteerCheckin} from './VolunteerCheckin';

const HEADINGS=['Name','Volunteer ID','QR card','Status'];
const cardStatus=person=>person.cardCode?'Assigned':'Unassigned';

function VolunteerSearch({showAll=false}){
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [volunteers,setVolunteers]=useState(null);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [attempt,setAttempt]=useState(0);

  useEffect(()=>{
    let active=true;
    api('/api/volunteer/checkin').then(({volunteers})=>{
      if(active)setVolunteers(volunteers);
    }).catch(cause=>{
      if(active)setError(cause.message);
    });
    return()=>{active=false;};
  },[attempt]);

  const needle=query.trim().toLowerCase();
  const showResults=showAll||Boolean(needle);
  const matches=volunteers?.filter(person=>
    (status==='all'||Boolean(person.cardCode)===(status==='assigned'))
    &&`${person.name} ${person.id} ${person.cardCode||''}`.toLowerCase().includes(needle)
  );
  const search=<label>Search<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={showAll?'Name, volunteer ID, or QR card':'Name or volunteer ID'}/></label>;
  const failure=error&&<p className="error" role="alert">{error} <button type="button" className="secondary compact" onClick={()=>{setError('');setAttempt(value=>value+1);}}>Try again</button></p>;

  function exportRoster(){
    const rows=matches.map(person=>[
      /^[\s]*[=+\-@]/.test(person.name)?`'${person.name}`:person.name,
      person.id,person.cardCode,cardStatus(person)
    ]);
    downloadCsv([HEADINGS,...rows],`codered-volunteers-${new Date().toISOString().slice(0,10)}.csv`);
  }

  if(showAll)return <>
    <section className="roster-tools panel volunteer-roster-tools" aria-label="Volunteer roster filters">
      {search}
      <label>QR status<select value={status} onChange={event=>setStatus(event.target.value)}>
        <option value="all">Any status</option>
        <option value="assigned">Assigned</option>
        <option value="unassigned">Unassigned</option>
      </select></label>
      <button type="button" className="secondary" disabled={!matches?.length} onClick={exportRoster}>Export {matches?.length??0} rows</button>
    </section>
    {failure}
    {notice&&<p className="notice" role="status">{notice}</p>}
    {!volunteers&&!error&&<section className="panel" role="status">Loading volunteer roster…</section>}
    {volunteers&&<>
      <p role="status"><strong>{matches.length}</strong> of {volunteers.length} volunteers</p>
      {matches.length===0?<section className="panel empty">{volunteers.length?'No volunteers match these filters.':'The volunteer roster is empty.'}</section>
        :<table className="roster-table volunteer-roster-table" aria-label="Volunteer roster">
          <thead><tr className="roster-head">{HEADINGS.map(heading=><th scope="col" key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{matches.map(person=><tr className="roster-row" key={person.id}>
            <td><Link to={`/admin/volunteers/${person.id}`}>{person.name}</Link></td>
            <td>{person.id}</td>
            <td>{person.cardCode||'—'}</td>
            <td><div className="volunteer-roster-status">
              <span>{cardStatus(person)}</span>
              {person.cardCode&&<UnlinkVolunteerQr key={person.cardCode} volunteer={person} onUnlinked={message=>{
                setVolunteers(current=>current.map(row=>row.id===person.id?{...row,cardCode:null}:row));
                setNotice(message);
              }}/>}
            </div></td>
          </tr>)}</tbody>
        </table>}
    </>}
  </>;

  return <>
    {search}
    {error?failure
      :showResults&&<>
        {matches===undefined?<p className="inv-status" role="status">Loading volunteers…</p>
          :matches.length===0?<p className="inv-status" role="status">No matching volunteers.</p>
          :<div className="search-results">{matches.map(person=><Link className="participant-row" to={`/admin/volunteers/${person.id}`} key={person.id}>
            <strong>{person.name}</strong>
            <span>{person.id} · {person.cardCode?`QR ${person.cardCode}`:'No QR assigned'}</span>
          </Link>)}</div>}
      </>}
  </>;
}

export function FindVolunteer(){
  return <section className="panel admin-section" id="find-volunteer" aria-labelledby="find-volunteer-heading">
    <h2 id="find-volunteer-heading">Find volunteer</h2>
    <p>Search by name or volunteer ID, then open the volunteer record.</p>
    <VolunteerSearch/>
    <p className="admin-inline-link"><Link to="/admin/volunteers">Open full roster</Link></p>
  </section>;
}

export function VolunteerRoster(){
  const {volunteerId}=useParams();
  return <main className="shell volunteer-shell">
    <header>
      <BackButton to={volunteerId?'/admin/volunteers':'/#find-volunteer'}/>
      <h1>{volunteerId?'Volunteer record':'Volunteer roster'}</h1>
    </header>
    {volunteerId?<VolunteerCheckin key={volunteerId} volunteerId={volunteerId.toUpperCase()}/>
      :<VolunteerSearch showAll/>}
  </main>;
}
