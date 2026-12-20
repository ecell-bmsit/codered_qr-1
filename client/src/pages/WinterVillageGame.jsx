import {Link,useNavigate} from 'react-router-dom';
import {Icon} from '../arcade';

export function WinterVillageGame(){
  const navigate=useNavigate();
  function back(){
    if(window.history.state?.idx)navigate(-1);
    else navigate('/',{replace:true});
  }
  return <main className="winter-game-page" aria-label="Winter Village">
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
          <Link to="/timer">Timer & standings</Link>
          <Link to="/winter-challenges">Winter challenges</Link>
          <Link to="/quests">Quests</Link>
        </div>
      </details>
    </nav>
    <iframe title="Winter Village" src="/sprout-village/index.html" allow="fullscreen" />
  </main>;
}
