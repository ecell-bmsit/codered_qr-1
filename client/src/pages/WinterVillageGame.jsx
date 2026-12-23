import {useAuth} from '../auth';
import {currentVillage,villageName} from '../villages';
import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Icon} from '../arcade';

export function WinterVillageGame(){
  const {user}=useAuth();
  const [world,setWorld]=useState(currentVillage);
  const village=villageName(world);
  useEffect(()=>{sessionStorage.setItem('codered-current-village',world);},[world]);
  const navigate=useNavigate();
  const frame=useRef(null);
  useEffect(()=>{
    function enter(event){
      if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow)return;
      const {type,house}=event.data||{};
      if(type==='village-next') setWorld(current=>current==='default'?'doom':current==='doom'?'dune':'default');
      if(type==='winter-house'&&['1','2','3','4'].includes(house)){
        navigate(house==='2'?'/games':'/winter-challenges?house='+house);
      }
    }
    window.addEventListener('message',enter);
    return ()=>window.removeEventListener('message',enter);
  },[navigate]);
  function back(){
    if(window.history.state?.idx)navigate(-1);
    else navigate('/',{replace:true});
  }
  return <main className="winter-game-page" data-world={world} aria-label={village}>
    <nav className="village-controls" aria-label="Village navigation">
      <button onClick={back} autoFocus><Icon name="arrow"/> Back</button>
    </nav>
    <iframe ref={frame} key={village} data-world={world} title={village} src="/sprout-village/index.html" allow="fullscreen" />
  </main>;
}
