import {useAuth} from '../auth';
import {villageName} from '../villages';
import {useEffect,useRef} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Icon} from '../arcade';

export function WinterVillageGame(){
  const {user}=useAuth();
  const village=villageName(user.villageTheme);
  const navigate=useNavigate();
  const frame=useRef(null);
  useEffect(()=>{
    function enter(event){
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow)return;
      const {type,house}=event.data||{};
      if(type==='winter-house'&&['1','2','3','4'].includes(house)){
        navigate('/winter-challenges?house='+house);
      }
    }
    window.addEventListener('message',enter);
    return ()=>window.removeEventListener('message',enter);
  },[navigate]);
  function back(){
    if(window.history.state?.idx)navigate(-1);
    else navigate('/',{replace:true});
  }
  return <main className="winter-game-page" data-world={user.villageTheme} aria-label={village}>
    <nav className="village-controls" aria-label="Village navigation">
      <button onClick={back} autoFocus><Icon name="arrow"/> Back</button>
      <details onKeyDown={event=>{
        if(event.key==='Escape'){
          event.currentTarget.open=false;
          event.currentTarget.querySelector('summary').focus();
        }
      }}>
        <summary><Icon name="menu"/> Menu</summary>
        <div>
          <Link to="/">Portal home</Link>
          <Link to="/timer">Event timer</Link>
          <Link to="/winter-challenges">Winter challenges</Link>
          <Link to="/leaderboard">Winter leaderboard</Link>
        </div>
      </details>
    </nav>
    <iframe ref={frame} key={village} data-world={user.villageTheme} title={village} src="/sprout-village/index.html" allow="fullscreen" />
  </main>;
}
