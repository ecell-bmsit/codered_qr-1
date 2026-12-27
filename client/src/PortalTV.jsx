import {useLayoutEffect,useRef,useState} from 'react';
import {Link,Routes,useLocation,useNavigate,useNavigationType} from 'react-router-dom';
import {useAuth} from './auth';
import {Television} from './Television';
import {ErrorBoundary} from './ErrorBoundary';
import './tv-pages.css';
import './channels.css';

const routePath=location=>location.pathname.replace(/\/+$/,'').toLowerCase()||'/';
const fullViewport=path=>path==='/game'||path==='/seating'||path==='/demo/seating';
const powerOff=[
  {transform:'scale(1)',opacity:1,easing:'cubic-bezier(.6,0,.9,.55)'},
  {transform:'scale(1,.005)',opacity:1,offset:.54,easing:'ease-in'},
  {transform:'scale(.006,.005)',opacity:1,offset:.88},
  {transform:'scale(.001,.002)',opacity:0}
];

// No portal loading screen: the page stays blank until ready, and the village game shows its own loader.
export function ScreenWait(){return null;}

export function PortalTV({children}){
  const {user,loading,shell}=useAuth();
  const location=useLocation();
  const path=routePath(location);
  const staffPath=/^\/(staff|admin|volunteer|timer\/control)/.test(path);
  const role=user?.role||(loading&&path!=='/login'&&path!=='/timer'?shell:'');
  if(path==='/timer')return <PortalStage location={location}>{children}</PortalStage>;
  if(staffPath||role==='admin'||role==='volunteer')return <Routes>{children}</Routes>;
  if(fullViewport(path))return <Routes>{children}</Routes>;
  return <PortalStage location={location}>{children}</PortalStage>;
}

function PortalStage({location,children}){
  // Freeze the outgoing route (including its iframe) until the beam goes dark.
  // This also handles browser history and rapid reversals without click interception.
  const [shown,setShown]=useState(location);
  const stage=useRef(null);
  const flash=useRef(null);
  const opening=useRef(false);
  const open=fullViewport(routePath(shown));
  const crossing=open!==fullViewport(routePath(location));
  const display=crossing?shown:location;
  useLayoutEffect(()=>{
    if(!crossing&&shown!==location){
      setShown(location);
      return;
    }
    if(!crossing&&!opening.current)return;
    opening.current=false;
    const node=stage.current;
    if(!node.animate){setShown(location);return;}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timing={duration:reduced?90:crossing?380:320,direction:crossing?'normal':'reverse',fill:'both'};
    const animation=node.animate(reduced?[{opacity:1},{opacity:0}]:powerOff,timing);
    const beam=reduced?null:flash.current.animate([
      {opacity:0},{opacity:0,offset:.35},{opacity:1,offset:.53},{opacity:1}
    ],timing);
    animation.onfinish=()=>{
      if(crossing){
        opening.current=true;
        setShown(location);
      }else{
        animation.cancel();
        beam?.cancel();
      }
    };
    return ()=>{
      animation.onfinish=null;
      animation.cancel();
      beam?.cancel();
    };
  },[location,shown,crossing]);
  const routes=<Routes location={display}>{children}</Routes>;
  return <div className="portal-stage">
    <div className="portal-picture" ref={stage} inert={crossing?'':undefined}>
      {open?routes:<Cabinet location={display}>{routes}</Cabinet>}
      <div className="portal-beam" ref={flash} aria-hidden="true"/>
    </div>
  </div>;
}

function Cabinet({location,children}){
  const {user,loading,logout}=useAuth();
  const {pathname,key}=location;
  const path=routePath(location);
  const navigation=useNavigationType();
  const navigate=useNavigate();
  const content=useRef(null);
  const lastMenu=useRef(null);
  useLayoutEffect(()=>{
    const screen=content.current;
    if(!screen||loading||(path==='/login'&&screen.contains(document.activeElement)))return;
    const restore=path==='/menu'&&navigation==='POP'&&lastMenu.current?.key===key;
    const target=restore&&screen.querySelector(`[href="${lastMenu.current.href}"]`);
    screen.scrollTop=restore?lastMenu.current.top:0;
    (target||screen).focus({preventScroll:true});
  },[key,path,navigation,loading]);
  const ready=user?.onboardingCompleted&&path!=='/timer';
  const program=path!=='/'&&path!=='/venturex'&&path!=='/login'&&path!=='/timer';
  const venturex=path.startsWith('/venturex')||(path==='/login'&&location.search.includes('event=venturex'));
  const home=venturex?'/venturex':'/';
  function rememberMenu(event){
    const link=event.target.closest('a');
    if(link)lastMenu.current={key,href:link.pathname,top:content.current.scrollTop};
  }
  function back(){
    if(window.history.state?.idx)navigate(-1);
    else navigate('/',{replace:true});
  }
  return <Television program={program} ready={ready} venturex={venturex} timer={path==='/timer'} onBack={back}>
    {program&&(ready||user||!loading)&&<nav className="tv-toolbar" data-ready={ready} aria-label="Portal" onKeyDown={event=>event.stopPropagation()}>
      {ready&&<>
        <button onClick={back}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2"/></svg>Back
        </button>
        <Link to={home}>Home</Link>
      </>}
      {user&&!ready&&<button onClick={logout}>Log out</button>}
      {!user&&!loading&&<Link to={venturex?'/login':'/login'}>Login</Link>}
    </nav>}
    <div className={`tv-content${venturex?' venturex-content':''}`} key={pathname} ref={content} tabIndex={-1}
      onClickCapture={path==='/menu'?rememberMenu:undefined}>
      <ErrorBoundary>{loading&&path!=='/timer'?<ScreenWait/>:children}</ErrorBoundary>
    </div>
  </Television>;
}
