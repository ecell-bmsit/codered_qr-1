import {useEffect,useRef,useState} from 'react';
import {Navigate,useNavigate} from 'react-router-dom';
import {api} from '../api';
import {useAuth} from '../auth';
import {Icon} from '../arcade';

const resendDelay=60;

export function Login(){
  const {user,loading,setUser}=useAuth();
  const navigate=useNavigate();
  const input=useRef(null);
  const [email,setEmail]=useState('');
  const [otp,setOtp]=useState('');
  const [sent,setSent]=useState(false);
  const [pending,setPending]=useState(null);
  const [error,setError]=useState('');
  const [resendAt,setResendAt]=useState(0);
  const [seconds,setSeconds]=useState(0);
  const busy=pending!==null;

  useEffect(()=>{
    if(!sent||!resendAt)return;
    const timer=setInterval(()=>{
      const remaining=Math.ceil((resendAt-Date.now())/1000);
      setSeconds(Math.max(0,remaining));
      if(remaining<=0)clearInterval(timer);
    },1000);
    return ()=>clearInterval(timer);
  },[sent,resendAt]);

  if(user)return <Navigate to="/" replace/>;

  async function request(action){
    if(loading||busy)return;
    setPending(action);
    setError('');
    try{
      if(action==='verify'){
        const result=await api('/api/auth/otp/verify',{method:'POST',body:JSON.stringify({email,otp})});
        if(!result.user)throw new Error('Could not sign in. Please try again.');
        setUser(result.user);
        const requested=new URLSearchParams(window.location.search).get('returnTo');
        const safe=(/^\/qr\/\d{3}$/.test(requested||'')||requested?.startsWith('/nfc/t/'))?requested:null;
        navigate(safe||(result.user.onboardingCompleted?'/':'/profile'),{replace:true});
      }else{
        await api('/api/auth/otp/generate',{method:'POST',body:JSON.stringify({email})});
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
        <h1 id="login-title">{sent?'Check your inbox':'Player login'}</h1>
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
    </form>
  </main>;
}
