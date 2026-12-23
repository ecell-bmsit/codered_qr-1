import {useEffect,useRef,useState} from 'react';
import {Navigate,useNavigate,useSearchParams} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {Icon} from '../arcade';

const resendDelay=60;
function safeParticipantReturn(requested,venturex){
  if(!requested||!requested.startsWith('/')||requested.startsWith('//')||requested.includes('\\')||requested.includes('://'))return null;
  if(venturex)return requested==='/venturex'||requested.startsWith('/venturex/')?requested:null;
  if(requested.startsWith('/venturex')||requested.startsWith('/login')||requested.startsWith('/staff-login'))return null;
  return requested;
}

export function Login(){
  const {user,loading,setUser,logout}=useAuth();
  const navigate=useNavigate();
  const [searchParams,setSearchParams]=useSearchParams();
  const event=searchParams.get('event');
  const venturex=event==='venturex';
  const input=useRef(null);
  const [email,setEmail]=useState('');
  const [otp,setOtp]=useState('');
  const [sent,setSent]=useState(false);
  const [pending,setPending]=useState(null);
  const [error,setError]=useState('');
  const [resendAt,setResendAt]=useState(0);
  const [seconds,setSeconds]=useState(0);
  const [venturexOpen,setVenturexOpen]=useState(null);
  const busy=pending!==null;

  useEffect(()=>{
    if(!venturex){setVenturexOpen(null);return;}
    let current=true;
    api('/api/venturex/status').then(body=>{if(current)setVenturexOpen(body.registrationOpen===true);}).catch(()=>{if(current)setVenturexOpen(false);});
    return()=>{current=false;};
  },[venturex]);

  useEffect(()=>{
    if(!sent||!resendAt)return;
    const timer=setInterval(()=>{
      const remaining=Math.ceil((resendAt-Date.now())/1000);
      setSeconds(Math.max(0,remaining));
      if(remaining<=0)clearInterval(timer);
    },1000);
    return ()=>clearInterval(timer);
  },[sent,resendAt]);

  if(user){
    const wanted=venturex?'venturex26':event==='codered'?'codered26':null;
    if(wanted&&user.eventKey&&user.eventKey!==wanted)return <main className="channel tv-login"><section className="panel login-card"><h1>Switch event</h1><p>You are signed in to {user.eventKey==='venturex26'?'VentureX 26':'CodeRed 26'}.</p><button type="button" onClick={()=>logout()}>Log out and switch</button></section></main>;
    const requested=searchParams.get('returnTo');
    const safe=safeParticipantReturn(requested,user.eventKey==='venturex26');
    return <Navigate to={safe||(user.eventKey==='venturex26'?'/venturex':'/')} replace/>;
  }

  function chooseEvent(value){
    const next=new URLSearchParams(searchParams);
    next.set('event',value);
    setSearchParams(next);
  }

  if(event!=='codered'&&!venturex)return <main className="channel tv-login tv-login-panel"><section className="panel login-card" aria-labelledby="event-login-title">
    <h1 id="event-login-title">Choose your event</h1>
    <div className="login-actions" role="group" aria-label="Event login">
      <button type="button" onClick={()=>chooseEvent('codered')}>CodeRed 26 login</button>
      <button type="button" onClick={()=>chooseEvent('venturex')}>VentureX 26 login</button>
    </div>
  </section></main>;

  if(venturex&&venturexOpen===null)return <main className="channel tv-login tv-login-panel"><section className="panel login-card"><h1>VentureX 26 login</h1><p role="status">Checking registration…</p></section></main>;
  if(venturex&&venturexOpen===false)return <main className="channel tv-login tv-login-panel"><section className="panel login-card">
    <h1>VentureX 26 login</h1>
    <p>VentureX registration is not open yet.</p>
    <button type="button" className="change-email" onClick={()=>chooseEvent('codered')}>CodeRed 26 login</button>
  </section></main>;

  async function request(action){
    if(loading||busy)return;
    setPending(action);
    setError('');
    try{
      if(action==='verify'){
        const result=await api(venturex?'/api/venturex/auth/otp/verify':'/api/auth/otp/verify',{method:'POST',body:JSON.stringify({email,otp})});
        if(!result.user)throw new Error('Could not sign in. Please try again.');
        setUser(result.user);
        const requested=new URLSearchParams(window.location.search).get('returnTo');
        const safe=safeParticipantReturn(requested,venturex);
        navigate(safe||(venturex?'/venturex':result.user.onboardingCompleted?'/':'/profile'),{replace:true});
      }else{
        await api(venturex?'/api/venturex/auth/otp/generate':'/api/auth/otp/generate',{method:'POST',body:JSON.stringify({email})});
        setOtp('');
        setSent(true);
        setSeconds(resendDelay);
        setResendAt(Date.now()+resendDelay*1000);
        if(action==='resend')input.current?.focus();
      }
    }catch(e){
      setError(e.message);
      input.current?.focus();
      if(action==='verify')input.current?.select();
    }finally{
      setPending(null);
    }
  }

  function changeEmail(){
    setSent(false);
    setOtp('');
    setError('');
  }

  return <main className="channel tv-login">
    <form aria-labelledby="login-title" aria-busy={loading||busy} onSubmit={event=>{
      event.preventDefault();
      request(sent?'verify':'send');
    }}>
      <div className="login-heading">
        <h1 id="login-title">{sent?'Check your inbox':venturex?'VentureX 26 login':'CodeRed 26 login'}</h1>
        {error?<p role="alert" id="login-hint">{error}</p>:
          <p id="login-hint">{sent?email:'We’ll email you a one-time code.'}</p>}
      </div>
      {sent?<label key="code">
        <span>Login code <small>6–8 digits</small></span>
        <input ref={input} className="arc-code" name="otp" value={otp}
          onChange={e=>{setOtp(e.target.value.replace(/\D/g,'').slice(0,8));setError('');}}
          inputMode="numeric" pattern="[0-9]{6,8}" minLength={6}
          required autoFocus autoComplete="one-time-code" readOnly={busy} aria-describedby="login-hint"/>
      </label>:<label key="email">
        Email
        <span className="login-address">
          <Icon name="mail"/>
          <input ref={input} name="email" type="email" value={email}
            onChange={e=>{setEmail(e.target.value);setError('');}}
            required autoComplete="email" autoFocus={!!resendAt} readOnly={busy}
            placeholder="you@college.edu" aria-describedby="login-hint"/>
        </span>
      </label>}
      <button className="screen-key" type="submit" disabled={loading||busy}>
        {pending==='verify'?'Verifying…':pending==='send'?'Sending…':sent?'Verify and enter':'Send login code'}
        <Icon name="arrow"/>
      </button>
      {sent&&<div className="login-actions">
        <button type="button" className="change-email" disabled={busy} onClick={changeEmail}>Change email</button>
        <button type="button" disabled={busy||seconds>0} onClick={()=>request('resend')}>
          {pending==='resend'?'Sending…':seconds?`Resend in ${seconds}s`:'Resend code'}
        </button>
      </div>}
      <button type="button" className="change-email" disabled={busy} onClick={()=>chooseEvent(venturex?'codered':'venturex')}>{venturex?'CodeRed 26 login':'VentureX 26 login'}</button>
    </form>
  </main>;
}
