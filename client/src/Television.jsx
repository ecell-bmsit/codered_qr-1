import {useEffect,useState} from 'react';
import {Link,NavLink} from 'react-router-dom';
import {Icon} from './arcade';
import {ArcadeCabinet} from './artwork/ArcadeCabinet';
import {CrMark} from './artwork/CrMark';
import {TubeFinish} from './artwork/TubeFinish';
import {SkinMatrix,SkinPower,SkinSignal} from './artwork/timerSkins';
import {DESIGNS,nextDesign,useTimerDesign} from './timerDesign';
import './arcade.css';
import './television.css';
import './timer-skins.css';

function useMedia(query){
  const [matches,setMatches]=useState(()=>matchMedia(query).matches);
  useEffect(()=>{
    const media=matchMedia(query);
    const update=()=>setMatches(media.matches);
    update();
    media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[query]);
  return matches;
}

function MailMatrix(){
  return <div className="readout mail-matrix" aria-hidden="true">
    <svg viewBox="0 0 44 40" shapeRendering="crispEdges">
      <path fill="currentColor" d="M7 6h1v5H7zM5 8h5v1H5zM36 28h1v5h-1zM34 30h5v1h-5zM39 10h1v1h-1zM5 27h1v1H5zM13 33h1v1h-1z"/>
      <path fill="var(--cream)" d="M33 5h1v3h-1zM32 6h3v1h-3zM9 30h1v3H9zM8 31h3v1H8zM15 4h1v1h-1zM30 35h1v1h-1z"/>
      <g className="matrix-mail">
        {[false,true].map(flip=><g key={String(flip)} transform={flip?'translate(44 0) scale(-1 1)':undefined}>
          <path fill="var(--case)" d="M1 13h7v1h3v1h3v11H8v-2H6v-2H4v-3H2v-3H1z"/>
          <path fill="var(--cream)" d="M2 14h6v1h3v1h2v9H9v-2H7v-2H5v-3H3v-2H2z"/>
          <path fill="#62dad1" d="M3 17h5v1H3zM5 20h5v1H5zM7 22h4v1H7zM9 24h3v1H9z"/>
        </g>)}
        <rect x="11" y="13" width="22" height="16" fill="var(--case)"/>
        <rect x="12" y="14" width="20" height="14" fill="currentColor"/>
        <path fill="#38b9bb" d="M12 15h20v2h-3v2h-3v2h-8v-2h-3v-2h-3zM12 26h20v2H12z"/>
        <path className="matrix-flap" fill="var(--cream)" d="M12 14h20v1h-3v2h-3v2h-3v2h-2v-2h-3v-2h-3v-2h-3z"/>
        <g className="matrix-letter">
          <path fill="var(--case)" d="M14 7h16v11h-3v2h-3v2h-4v-2h-3v-2h-3z"/>
          <path fill="var(--cream)" d="M15 8h14v9h-3v2h-3v2h-2v-2h-3v-2h-3z"/>
        </g>
        <path className="matrix-heart" fill="#ed3279" d="M19 18h2v1h2v-1h2v1h1v3h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-3h1z"/>
      </g>
    </svg>
  </div>;
}

function Instruments({ready,phone,onBack,venturex,timer,skin}){
  const root=venturex?'/venturex':'';
  const mark=<CrMark/>;
  const waveform=skin?<SkinSignal skin={skin}/>:<svg className="signal-bars" viewBox="0 0 88 30" fill="currentColor" aria-hidden="true">
    {[8,16,25,13,21,29,22,13,8].map((h,i)=><rect key={i} x={i*10} y={15-h/2} width="6" height={h}/>)}
  </svg>;
  return <div className="cab-instruments" data-ready={ready}>
    <div className="instrument power" aria-hidden="true">
      <span>Power</span>
      <div className="readout">
        {skin?<SkinPower skin={skin}/>:<svg viewBox="0 0 88 22" fill="currentColor">
          {[12,44,76].map(x=><path key={x} transform={`translate(${x} 11)`}
            d="M-11 -7H-8V-10H-3V-7H3V-10H8V-7H11V1H8V4H5V7H2V10H-2V7H-5V4H-8V1H-11Z"/>)}
        </svg>}
      </div>
    </div>
    <div className="instrument piece">
      <span>Piece</span>
      {ready?<NavLink to={`${root}/menu`} className="readout" aria-label="Menu">
        {mark}<b><Icon name="menu"/>Menu</b>
      </NavLink>:timer?<button type="button" className="readout" aria-label="CodeRed logo: change timer theme" title="Change timer theme" onClick={nextDesign}>{mark}<b>CodeRed</b></button>
        :<div className="readout">{mark}<b>CodeRed</b></div>}
    </div>
    <div className="instrument signal">
      <span>Signal</span>
      {ready?<NavLink to={`${root}/operations`} className="readout" aria-label="Announcements and help">
        {waveform}<b>Updates</b>
      </NavLink>:<div className="readout">{waveform}</div>}
    </div>
    <div className="instrument matrix">
      <span>Matrix</span>
      {ready?<nav className="readout" aria-label="Quick tools">
        <NavLink to={`${root}/network`} aria-label="Networking"><Icon name="people"/>Network</NavLink>
        {phone?<NavLink to={root||'/'} end><Icon name="home"/>Home</NavLink>
          :<button type="button" onClick={onBack}><Icon name="back"/>Back</button>}
        {phone?<button type="button" onClick={onBack}><Icon name="back"/>Back</button>
          :<NavLink to={venturex?'/venturex/map':'/campus-map'} aria-label="Campus map"><Icon name="map"/>Map</NavLink>}
        <NavLink to={venturex?'/venturex/pass':'/game'} aria-label={venturex?'My event pass':'Village'}><Icon name={venturex?'pass':'village'}/>{venturex?'Pass':'Village'}</NavLink>
      </nav>:skin?<SkinMatrix skin={skin}/>:<MailMatrix/>}
    </div>
  </div>;
}

export function Television({children,program=false,ready=false,venturex=false,timer=false,onBack}){
  const phone=useMedia('(max-aspect-ratio: 1/1)');
  const reduced=useMedia('(prefers-reduced-motion: reduce)');
  const [paused,setPaused]=useState(null);
  const stopped=paused??reduced;
  // Only the paint changes with the theme. The page inside, and its clock, stay mounted.
  const design=useTimerDesign();
  const skin=timer&&design!==DESIGNS[0]?design:undefined;
  return <div className="arc-world tv-world" data-skin={skin} data-timer={timer||undefined}>
    <div className="tv-shell" data-paused={stopped||program}>
      <ArcadeCabinet phone={phone} program={program} paused={stopped} skin={skin}/>
      <TubeFinish phone={phone}/>
      <div className="tv-screen" data-program={program}>
        {!program&&<div className="cab-nav">
          <button className="cab-pause" aria-label={stopped?'Play animation':'Pause animation'}
            title={stopped?'Play animation':'Pause animation'} onClick={()=>setPaused(!stopped)}>
            <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <path d={stopped?'M3 2L14 8 3 14Z':'M3 2H7V14H3ZM9 2H13V14H9Z'}/>
            </svg>
          </button>
        </div>}
        {children}
      </div>
      <Instruments ready={ready} phone={phone} venturex={venturex} timer={timer} skin={skin} onBack={onBack}/>
    </div>
  </div>;
}
