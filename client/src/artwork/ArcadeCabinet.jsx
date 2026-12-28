import {memo} from 'react';
import {FallingBlocks} from './FallingBlocks';
import {SKINS,SkinBlock,SkinFigure,SkinScene} from './timerSkins';

// The two drawing spaces correspond to the landscape and portrait cabinets.
// The cabinet is vector geometry; only the village player uses the game's art.
function Paint({skin}){
  const c=SKINS[skin||'cabinet'];
  return <defs>
    <linearGradient id="cab-paint" x2="0" y2="1">
      <stop stopColor={c.paint[0]}/><stop offset=".4" stopColor={c.paint[1]}/>
      <stop offset=".82" stopColor={c.paint[2]}/><stop offset="1" stopColor={c.paint[3]}/>
    </linearGradient>
    <linearGradient id="cab-pink" x2=".2" y2="1">
      <stop stopColor={c.slash[0]}/><stop offset=".6" stopColor={c.slash[1]}/><stop offset="1" stopColor={c.slash[2]}/>
    </linearGradient>
    <linearGradient id="cab-brow" x2="0" y2="1">
      <stop stopColor={c.brow[0]}/><stop offset="1" stopColor={c.brow[1]}/>
    </linearGradient>
    <linearGradient id="cab-rim">
      <stop stopColor={c.rim[0]}/><stop offset=".55" stopColor={c.rim[1]}/><stop offset="1" stopColor={c.rim[2]}/>
    </linearGradient>
    <linearGradient id="cab-chin" x2="0" y2="1">
      <stop stopColor={c.chin[0]}/><stop offset="1" stopColor={c.chin[1]}/>
    </linearGradient>
    <radialGradient id="cab-edges" r=".68">
      <stop offset=".52" stopColor="#050225" stopOpacity="0"/>
      <stop offset=".84" stopColor="#090323" stopOpacity=".21"/>
      <stop offset="1" stopColor="#030017" stopOpacity=".87"/>
    </radialGradient>
    <radialGradient id="cab-phosphor" r=".68">
      <stop stopColor={c.phosphor[0]}/><stop offset=".63" stopColor={c.phosphor[1]}/>
      <stop offset=".85" stopColor={c.phosphor[2]}/><stop offset="1" stopColor={c.phosphor[3]}/>
    </radialGradient>
    <pattern id="cab-pixels" width="3" height="3" patternUnits="userSpaceOnUse">
      <path d="M0 0H3 M0 0V3" fill="none" stroke={skin==='doomsday'?'#504c42':'#145346'} strokeOpacity={skin==='doomsday'?.055:.16}/>
    </pattern>
    <g id="cab-block" strokeLinejoin="round">
      <rect width="42" height="38" fill={c.block[0]} stroke={c.block[1]} strokeWidth="2"/>
      <path fill="currentColor" d="M2 2H40V20H23V36H2Z"/>
      <path d="M3 35V3H39" fill="none" stroke={c.block[2]} strokeWidth="2"/>
      {skin&&<SkinBlock skin={skin}/>}
    </g>
  </defs>;
}

function Surround({phone,program,paused,skin}){
  const c=SKINS[skin||'cabinet'];
  return <>
    <path fill={skin?c.ink:'#090523'} d="M0 0H1024V1024H0Z"/>
    <g transform={phone?'translate(0 652) scale(1 .68)':undefined}>
    <path fill="url(#cab-paint)" d={phone?'M0 0H576V789H0Z':
      'M25 0H999L1024 500H0Z'}/>
    <path stroke={c.ink} strokeWidth="2" fill="url(#cab-pink)" d={phone
      ?'M0 0H295L0 53ZM224 61L293 0H405ZM0 158L167 146L45 267H0ZM239 227L310 160H379ZM264 312L526 158L492 279L576 258V313ZM486 100L576 0V51Z'
      :'M48 45L97 35L44 75ZM67 110L207 0L194 176L18 241L21 219L188 61ZM58 265L112 232L137 226L108 250ZM0 444L195 307L190 405L0 477ZM0 520L72 508L0 545ZM805 38L800 0H866L943 78ZM801 81L976 203L982 216L1001 252L811 192ZM938 496L1024 513V560Z'}/>
    </g>
    {/* On phones the bezel fills the first 653 units; the controls sit below it. */}
    <g transform={phone?'translate(0 -429) scale(1 1.37)':undefined}>
    <path fill={c.rim[1]} d={phone?'M0 313H554L576 790H0Z':'M208 0H798L853 500H155Z'}/>
    <path fill="url(#cab-brow)" d={phone
      ?'M0 313H554L502 358H56Z'
      :'M208 0H798L743 37H264Z'}/>
    <path fill={skin?c.ink:'#090624'} d={phone
      ?'M0 313H554C442 305 463 341 346 325S312 353 179 326S80 364 0 318Z'
      :'M208 0H798C701 -20 690 16 577 4S515 28 405 7S271 38 208 0Z'}/>
    <path fill="url(#cab-rim)" d={phone?'M0 313L57 357V753L0 784Z':'M208 0L265 37V463L155 499Z'}/>
    <path fill="url(#cab-rim)" transform={phone?'translate(556 0) scale(-1 1)':'translate(1008 0) scale(-1 1)'}
      d={phone?'M0 313L57 357V753L0 784Z':'M208 0L265 37V463L155 499Z'}/>
    <path fill="url(#cab-chin)" d={phone?'M0 790L54 752H510L576 790Z':'M155 500L247 462H762L859 500Z'}/>
    <Glass phone={phone} program={program} paused={paused} skin={skin}/>
    </g>
  </>;
}

// Normalized tube coordinates: bow the vertical rulings towards the edges.
const glass='M46 0H494Q568 204 516 416H20Q-27 200 46 0Z';
function VillagePlayer({phone,skin}){
  // The game uses a 4×4 sheet of 48px cells. The first two idle poses
  // differ by one pixel at the neck. Keep the portal costume in sync.
  return <g className="cab-player">
    <g transform={phone?'translate(-12 0) scale(1.48 1)':undefined}>
      <ellipse cx="28" cy="55" rx="21" ry="4" fill="#22534c" opacity=".32"/>
      {skin?<svg width="70" height="56" viewBox="0 0 25 20" overflow="visible"><SkinFigure skin={skin}/></svg>
      :<svg width="70" height="56" viewBox="0 0 20 16" overflow="hidden">
        <filter id="cab-player-ink" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.38" intercept="-.35"/>
            <feFuncG type="linear" slope="1.38" intercept="-.32"/>
            <feFuncB type="linear" slope="1.55" intercept="-.53"/>
          </feComponentTransfer>
        </filter>
        <image className="cab-sprite" href="/sprout-village/assets/characters/player.png?v=7"
          x="-16" y="-16" width="192" height="192" filter="url(#cab-player-ink)"/>
        <g className="cab-costume" shapeRendering="crispEdges">
          <path fill="#64e4c0" d="M6 3h4v1H6zM6 4h2v1H6z"/>
          <path fill="#f16396" d="M3 8h2v1H3zM11 8h2v1h-2z"/>
          <path fill="#28143d" d="M4 10h8V9h3V8h4v3h-2v1h-5v1H4z"/>
          <path fill="#e32975" d="M5 10h8v1h-2v1H5zM13 10h2V9h3v1h-2v1h-3z"/>
          <path fill="#ff9bbc" d="M5 10h5v1H5z"/>
          <path fill="#8dffdb" d="M10 10h2v2h-2z"/>
        </g>
      </svg>}
    </g>
  </g>;
}

function Glass({phone,program,paused,skin}){
  const c=SKINS[skin||'cabinet'];
  return <g transform={phone?'translate(28 366) scale(.932 .92)':'translate(234 46)'}>
    <clipPath id="cab-face"><path d={glass}/></clipPath>
    <path d={glass} fill="none" stroke={c.glow} strokeWidth="24" opacity=".63" filter="blur(10px)"/>
    <path d={glass} fill="url(#cab-phosphor)" stroke={c.bezel} strokeWidth="16" paintOrder="stroke"/>
    {skin==='doomsday'&&<g stroke="#252c2d" strokeWidth="1.4">
      {[[-6,[76,173,270,367,464]],[422,[48,159,270,381,492]]].map(([y,positions])=>
        positions.map(x=><g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          <circle r="3.8" fill="#4d5759"/>
          <circle cy="-.6" r="2.8" fill="#a5afb4" stroke="none"/>
          <path d="M-1.5 1 1.5 -1" stroke="#5b6568"/>
        </g>)
      )}
    </g>}
    <g clipPath="url(#cab-face)">
      {skin&&<SkinScene skin={skin} phone={phone}/>}
      <g fill="none" stroke={c.grid} strokeOpacity={program ? .13 : .22} strokeWidth="1.15">
        {Array.from({length:15},(_,i)=>{
          const x=270+(i-7)*37;
          return <path key={i} d={`M${x} 0Q${x+(x-270)*.32} 206 ${x+(x-270)*.075} 416`}/>;
        })}
        {Array.from({length:13},(_,i)=><path key={i} d={`M0 ${i*32}h540`}/>)}
      </g>
      {!program&&<FallingBlocks paused={paused} colors={c.pieces} clear={c.clear}/>}
      {!program&&<VillagePlayer phone={phone} skin={skin}/>}
      <path fill={c.shine} d="M34 123Q1 213 26 355Q18 229 34 123ZM504 123Q542 226 515 355Q529 220 504 123Z"/>
      <path fill="url(#cab-pixels)" d={glass} opacity={program ? .28 : 1}/>
    </g>
  </g>;
}

// A close-up of the same glass leaves the full viewport available for touch play.
export function CabinetGlass(){
  return <svg className="gc-glass" aria-hidden="true" viewBox="274 49 453 410" preserveAspectRatio="none">
    <Paint/>
    <Glass program paused/>
  </svg>;
}

export const ArcadeCabinet=memo(function ArcadeCabinet({phone,program,paused,skin}){
  const width=phone?576:1024, height=phone?866:500;
  return <svg className="cab-drawing" aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    <Paint skin={skin}/>
    <Surround phone={phone} program={program} paused={paused} skin={skin}/>
    <rect width={width} height={height} fill="url(#cab-edges)"/>
  </svg>;
});
