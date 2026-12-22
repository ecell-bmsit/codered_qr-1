import {useEffect,useState} from 'react';
import {api} from '../api';
import {Icon} from '../arcade';
import './wifi.css';

const endpoint='/api/operations/wifi';

function useWifi(){
  const [wifi,setWifi]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    api(endpoint).then(data=>{if(active)setWifi(data);})
      .catch(err=>{if(active)setError(err.message);});
    return ()=>{active=false;};
  },[]);
  return {wifi,setWifi,error,setError};
}

export function Wifi(){
  return <main className="shell wifi-page">
    <header><h1><Icon name="wifi"/> Event Wi-Fi</h1></header>
    <WifiDetails/>
  </main>;
}

export function WifiDetails(){
  const {wifi,error}=useWifi();
  const [notice,setNotice]=useState('');
  async function copy(label,value){
    setNotice('');
    try{
      await navigator.clipboard.writeText(value);
      setNotice(label+' copied.');
    }catch{
      setNotice('Select the text to copy it.');
    }
  }
  return <div className="wifi-details">
    {error?<p role="alert">{error}</p>:!wifi?<p className="tv-wait-line" role="status">Loading Wi-Fi details…</p>:<>
      <p>{wifi.demo?'Demo only. Venue details will appear here.':'Choose this network in your Wi-Fi settings.'}</p>
      <dl>
        {[['Wi-Fi ID (SSID)',wifi.ssid],['Password',wifi.password]].map(([label,value])=>
          <div key={label}>
            <dt>{label}</dt>
            <dd><code dir="ltr">{value}</code>
              <button type="button" aria-label={'Copy '+label} onClick={()=>copy(label,value)}>Copy</button>
            </dd>
          </div>)}
      </dl>
      <p className="wifi-feedback" role="status">{notice}</p>
    </>}
  </div>;
}

export function WifiSettings(){
  const {wifi,setWifi,error,setError}=useWifi();
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [show,setShow]=useState(false);
  async function save(event){
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    setSaved(false);
    try{
      const result=await api(endpoint,{method:'PUT',body:JSON.stringify({
        ssid:fields.get('ssid'),password:fields.get('password'),
      })});
      setWifi(result);
      setSaved(true);
      setShow(false);
    }catch(err){setError(err.message);}
    finally{setSaving(false);}
  }
  return <section className="panel admin-section" id="wifi" aria-labelledby="wifi-heading">
    <h2 id="wifi-heading">Wi-Fi settings</h2>
    {error&&<p className="error" role="alert">{error}</p>}
    {!wifi&&!error&&<p role="status">Loading Wi-Fi details...</p>}
    {wifi&&<>
      <p>{wifi.demo?'Demo credentials are visible to participants.':'Participants can see these details in the event menu.'} Use the event guest network only.</p>
      {!wifi.canSave&&<p className="notice">Run migration 008 in Supabase to enable saving.</p>}
      <form onSubmit={save} onChange={()=>setSaved(false)} autoComplete="off">
        <label>Wi-Fi ID (SSID)
          <input required name="ssid" defaultValue={wifi.ssid} maxLength={32} disabled={saving} autoCapitalize="none" spellCheck={false}/>
        </label>
        <label htmlFor="wifi-pass">Password</label>
        <div className="wifi-password">
          <input id="wifi-pass" name="password" required type={show?'text':'password'} defaultValue={wifi.password}
            autoComplete="new-password" disabled={saving} maxLength={64} autoCapitalize="none" spellCheck={false}/>
          <button className="secondary" type="button" onClick={()=>setShow(!show)}>{show?'Hide':'Show'}</button>
        </div>
        <button type="submit" disabled={saving||!wifi.canSave}>{saving?'Saving...':'Save Wi-Fi details'}</button>
        {saved&&<p role="status">Wi-Fi details saved for participants.</p>}
      </form>
    </>}
  </section>;
}
