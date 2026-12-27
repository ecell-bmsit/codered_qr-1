// Paint and pictures for the arcade cabinet. The cabinet's shape, panels and motion
// are the same in every skin. Doomsday and Desert are only worn on /timer, and
// everything drawn in them is original art. The Doomsday poster was supplied.
const cabinet={
  paint:['#441269','#7d259b','#6035a0','#25114f'],slash:['#b21872','#fa399d','#cf2389'],ink:'#270934',
  brow:['#10132c','#62ca6b'],rim:['#120938','#274065','#76e18b'],chin:['#65b76c','#272357'],
  phosphor:['#edffe6','#d4ffcd','#9eefad','#5bbc82'],glow:'#6fff8f',bezel:'#468b67',grid:'#379b66',shine:'#ffffe6',
  block:['#77f895','#4d996b','#c0ff86'],pieces:['#54e782','#3bd7a8','#91e55d'],clear:'#edffc9'
};
const doomsday={
  paint:['#112521','#23483b','#1b352e','#101c1a'],slash:['#526064','#a5afb4','#778488'],ink:'#14171a',
  brow:['#30383b','#a5afb4'],rim:['#14171a','#526064','#a5afb4'],chin:['#778488','#242e30'],
  phosphor:['#f3efe4','#f3efe4','#ebe5d8','#dcd5c7'],glow:'#778488',bezel:'#444e50',grid:'#ded8cb',shine:'#fffaf0',
  block:['#384744','#14171a','#a5afb4'],pieces:['#263b35','#344b43','#40514c'],clear:'#f3efe4'
};
const desert={
  paint:['#4a1c12','#a9552a','#83401f','#2a0f0b'],slash:['#c07a2c','#ffd07a','#dc9a45'],ink:'#2a0f0b',
  brow:['#2a0f0b','#e0a04f'],rim:['#2a0f0b','#6b3521','#f0b765'],chin:['#d08e45','#40190f'],
  phosphor:['#ffedc0','#ffdc9a','#f3b765','#c9753a'],glow:'#ffc065',bezel:'#8f4f28',grid:'#b5652c',shine:'#fff6dc',
  block:['#eebc74','#7a3a1e','#ffe2a6'],pieces:['#d18d49','#c4743a','#dba25a'],clear:'#fff0c8'
};
export const SKINS={cabinet,doomsday,desert};

// Small pixel figures, drawn on the same 25 by 20 grid and moved along the same path.
const INK={
  doomsday:{k:'#04080a',v:'#4b3a78',p:'#7b66b5',y:'#f0bd4f',o:'#a86f22',f:'#f4ffe9',g:'#5dffa0'},
  desert:{k:'#2f0f12',r:'#b8432a',o:'#e2703a',t:'#2fb8ab',c:'#ffe0a0',s:'#8a4a2c',w:'#fff2cf'}
};
const FIGURES={
  // The Hour Warden: a clock for a head, a gear for a crown, a lantern for the last minute.
  doomsday:[
    '......kk.kkk.kk',
    '......ky.kyk.yk',
    '.....kyyyyyyyyyk',
    '....kyoffffffoyk',
    '....kyffffkfffyk',
    '....kyffffkfffyk',
    '....kyffffkkkfyk',
    '....kyffffffffyk',
    '....kyoffffffoyk',
    '.....kyyyyyyyyk',
    '....kkvkkkkkkvkkkkkk',
    '...kvvvpvvvvpvvvvvyk',
    '...kvkvvpvvpvvkkkkyk',
    '...kvkvvvyyvvvk.kyyyk',
    '...kvkvvvyyvvvk.kgggk',
    '...kykvvpvvpvvk.kgfgk',
    '....kvvpvvvvpvvkkgggk',
    '...kvvvpvvvvpvvkkyyyk',
    '...kkkkkkkkkkkkk.kkk',
    '.....kook..kook'],
  // The kite walker: hooded against the sand, with a kite that finds the wind.
  desert:[
    '..................kkkk',
    '......kkkkk......kttck',
    '.....kroooork...kttcck',
    '....krooooook...kktck.',
    '....krokkkkkk....wkk',
    '....krkcckcck...w.o',
    '....krkcckcck...w..o',
    '....krokkkkkk..w..o',
    '.....krrrrrk...w',
    'ttt.kttttttk..w',
    '.tttttttttk...w',
    'tt..krrrrrrkkkw',
    '....kroorrrrssk',
    '...krrooorrrkk',
    '...krrooorrrk',
    '...krroorrrrk',
    '..krrrooorrrrk',
    '..kkkkkkkkkkkk',
    '....ksk..ksk',
    '....kkk..kkkk']
};
export function SkinFigure({skin}){
  return <g className="cab-costume" shapeRendering="crispEdges">
    {FIGURES[skin].flatMap((row,y)=>[...row.matchAll(/([^.])\1*/g)].map(run=>
      <path key={`${run.index}-${y}`} fill={INK[skin][run[1]]} d={`M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`}/>))}
  </g>;
}

// Pixel art from scripts/draw-timer-skins.py.
const Art=({name,x=0,y=0,w,h,px})=><image className="skin-art" href={`/assets/timer/${name}.png`}
  x={x*px} y={y*px} width={w*px} height={h*px} preserveAspectRatio="none"/>;

// What shows on the glass, behind the falling blocks.
export function SkinScene({skin}){
  if(skin==='doomsday')return <>
    <radialGradient id="doom-poster-fade" gradientUnits="userSpaceOnUse"
      cx="0" cy="0" r="1" gradientTransform="translate(463 86) scale(86 96)">
      <stop stopColor="white"/>
      <stop offset=".52" stopColor="white" stopOpacity=".85"/>
      <stop offset="1" stopColor="white" stopOpacity="0"/>
    </radialGradient>
    <mask id="doom-poster-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="540" height="416">
      <path fill="url(#doom-poster-fade)" d="M0 0H540V416H0Z"/>
    </mask>
    <g fill="none" stroke="#74817d" strokeWidth="1.6" opacity=".36">
      <path id="doom-tracery" d="M40 414V96Q40 50 69 19Q98 50 98 96V414M48 414V97Q48 63 69 34Q90 63 90 97V414M48 226Q48 201 69 177Q90 201 90 226M48 133Q48 112 69 93Q90 112 90 133M69 93V414"/>
      <use href="#doom-tracery" transform="translate(540 0) scale(-1 1)"/>
    </g>
    <g mask="url(#doom-poster-mask)">
      <svg x="365" y="0" width="175" height="219" viewBox="666 0 700 876">
        <image href="/assets/timer/doomsday-poster.webp" width="1366" height="1213"/>
      </svg>
    </g>
  </>;
  // Open dunes under a low sun.
  return <g>
    <circle cx="270" cy="232" r="104" fill="#fff6d6" opacity=".55"/><circle cx="270" cy="232" r="82" fill="#fffbe8" opacity=".7"/>
    <path fill="#d08a4e" opacity=".75" d="M0 300 34 296 44 246 96 242 108 274 134 278 144 304H404L416 262 446 258 456 280 480 276 490 236 526 234 540 262V340H0Z"/>
    <path fill="#e5a560" d="M0 318Q90 278 190 302T390 296Q470 284 540 306V416H0Z"/>
    <path fill="#b9693a" d="M190 302Q250 316 300 348 380 360 430 340 320 322 250 304 215 298 190 302Z"/>
    <path fill="#c67c43" d="M0 356Q130 322 270 350T540 338V416H0Z"/>
  </g>;
}

// The same outline as the arcade block, cut from other stone.
export function SkinBlock({skin}){
  return skin==='doomsday'
    ?<path fill="#9fb8a8" d="M6 6h3v3H6zM34 6h3v3h-3zM6 30h3v3H6zM34 30h3v3h-3z"/>
    :<path d="M3 13Q14 9 24 13T40 12M3 25Q12 29 22 25T40 26" fill="none" stroke="#8f4a26" strokeOpacity=".6" strokeWidth="1.8"/>;
}

// Side-panel pictures: Power, Signal and Matrix.
export function SkinPower({skin}){
  return <svg viewBox="0 0 88 22" fill="currentColor">
    {[12,44,76].map(x=><path key={x} transform={`translate(${x} 11)`} d={skin==='doomsday'
      ?'M-8 -10H8V-7H6V-4L2 0 6 4V7H8V10H-8V7H-6V4L-2 0-6 -4V-7H-8Z'
      :'M-4 -5H4V-4H5V4H4V5H-4V4H-5V-4H-4ZM-1 -10H1V-7H-1ZM-1 7H1V10H-1ZM-10 -1H-7V1H-10ZM7 -1H10V1H7ZM-8 -8H-6V-6H-8ZM6 -8H8V-6H6ZM-8 6H-6V8H-8ZM6 6H8V8H6Z'}/>)}
  </svg>;
}
export function SkinSignal({skin}){
  return <svg className="signal-bars" viewBox="0 0 88 30" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
    <path d={skin==='doomsday'?'M0 20H20L34 4 30 16H46L40 27 60 10H88'
      :'M2 8Q13 0 24 8T46 8T68 8T86 7M2 17Q13 9 24 17T46 17T68 17T86 16M2 26Q13 18 24 26T46 26T68 26T86 25'}/>
  </svg>;
}
export function SkinMatrix({skin}){
  return <div className="readout mail-matrix" aria-hidden="true"><svg viewBox="0 0 44 40" shapeRendering="crispEdges">
    <path fill="currentColor" d="M7 6h1v5H7zM5 8h5v1H5zM36 31h1v5h-1zM34 33h5v1h-5zM39 7h1v1h-1zM5 31h1v1H5z"/>
    <g className="matrix-mail">{skin==='doomsday'
      ?<Art name="doomsday-matrix" px={.8} x={5.5} y={3} w={44} h={44}/>
      :<><circle cx="22" cy="19" r="13" fill="#ffcf74"/><path fill="#c67c43" d="M3 32Q12 27 22 31T41 30V35H3Z"/></>}
    </g>
  </svg></div>;
}
