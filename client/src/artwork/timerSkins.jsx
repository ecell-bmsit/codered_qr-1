// Paint and pictures for the arcade cabinet. The cabinet's shape, panels and motion
// are the same in every skin. Doomsday and Desert are only worn on /timer, and
// everything in them is original art: no film characters, props or logos.
const cabinet={
  paint:['#441269','#7d259b','#6035a0','#25114f'],slash:['#b21872','#fa399d','#cf2389'],ink:'#270934',
  brow:['#10132c','#62ca6b'],rim:['#120938','#274065','#76e18b'],chin:['#65b76c','#272357'],
  phosphor:['#edffe6','#d4ffcd','#9eefad','#5bbc82'],glow:'#6fff8f',bezel:'#468b67',grid:'#379b66',shine:'#ffffe6',
  block:['#77f895','#4d996b','#c0ff86'],pieces:['#54e782','#3bd7a8','#91e55d'],clear:'#edffc9'
};
const doomsday={
  paint:['#07140f','#17493a','#0f3428','#030a08'],slash:['#0d6b3d','#35d679','#128a4e'],ink:'#020806',
  brow:['#020806','#1f9a5b'],rim:['#020806','#123a2e','#35d679'],chin:['#1c8550','#04120d'],
  phosphor:['#1d7a51','#125a3c','#0a3a28','#051f16'],glow:'#35e07a',bezel:'#0d4a32',grid:'#5dffa0',shine:'#a8ffc4',
  block:['#2c5648','#020c08','#5f9c84'],pieces:['#1d3f34','#24574a','#17483a'],clear:'#a8ffc4'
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
  doomsday:{k:'#020806',b:'#3a8f70',h:'#6fd3a8',g:'#e6fff0',l:'#ffe2a0',d:'#d9a94e'},
  desert:{k:'#2f0f12',r:'#b8432a',o:'#e2703a',t:'#2fb8ab',c:'#ffe0a0',s:'#8a4a2c',w:'#fff2cf'}
};
const FIGURES={
  // The Bellkeeper: a crowned stone giant with a furnace for a head and a bell in hand.
  doomsday:[
    '.....k....k....k',
    '.....kk..khk..kk',
    '.....khkkhbhkkhk',
    '......khbbbbbhk',
    '.....khbbbbbbbk',
    '.....kbgkgkgkgk',
    '.....kbgkgkgkgk',
    '.....kbbgggggbk',
    '......kkbbbbkk',
    '....kkhhkkkkhhkk',
    '...khhbbbgbbbbbbkkkkk',
    '...khbbbgbbbbbbbbbbhk',
    '...khbkbbgbbbbkkkkklk',
    '...khbkbbbgbbbk..klldk',
    '...kbbkbbgbbbbk..klldk',
    '...kkkkbbbbbbbk.klllddk',
    '.....kbbbkkbbbk.kkkkkkk',
    '.....kbbk..kbbk...kgk',
    '....khbbk..khbbk',
    '....kkkkk..kkkkk'],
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

const Strider=({x,y,s})=><g transform={`translate(${x} ${y}) scale(${s})`}>
  <path fill="none" stroke="#6b2c1a" strokeWidth="6" strokeLinecap="round" d="M52 104l-5 46 3 48M72 104l-5 46 3 48M112 104l6 46 3 48M132 104l6 46 3 48"/>
  <path fill="#6b2c1a" d="M36 100C40 80 70 74 96 78 124 76 148 82 152 100 146 116 116 120 92 118 62 120 42 116 36 100ZM144 90 172 58 170 46 186 40 206 50 188 60 162 104Z"/>
  <path fill="#fff0c4" stroke="#a8552c" strokeWidth="4" d="M46 84C50 40 84 10 128 14 146 36 148 64 140 82 110 72 76 74 46 84ZM88 77C92 54 106 32 128 14M114 77C116 58 122 36 128 14"/>
</g>;

const World=()=><>
  <path fill="#0b2a20" d="M100 8 146 18 178 48 192 92 184 136 158 170 116 190 72 186 34 164 12 126 10 82 28 42 62 16Z"/>
  <path fill="none" stroke="#5dffa0" strokeWidth="5" strokeLinejoin="bevel" d="M14 128 52 118 74 132 104 112 128 122 148 92 190 86M74 132 66 160 76 186M104 112 96 78 112 48 100 10M128 122 140 150 134 180"/>
</>;

// What shows on the glass, behind the falling blocks. The tube is 540 by 416.
export function SkinScene({skin}){
  if(skin==='doomsday')return <g>
    <path fill="#06281c" opacity=".7" d="M0 92 80 70 150 104 250 78 330 112 440 82 540 108V148L420 130 300 152 190 128 90 150 0 130Z"/>
    <circle cx="424" cy="128" r="96" fill="#35e07a" opacity=".16"/><circle cx="424" cy="128" r="78" fill="#35e07a" opacity=".22"/>
    <g transform="translate(360 64) scale(.64)" opacity=".85"><World/></g>
    <path fill="#0b3f2c" d="M0 416V292L22 280 34 296V270L58 262 70 278V300H92V246L104 226 116 250V302H140V276L170 268V298H196V254L212 262 226 240V300H252V282L286 274V304H306V250L330 262V300H352V236L364 218 374 242V298H404V272L436 264V300H458V254L480 244 492 262V300H514V278L540 268V416Z"/>
    <path fill="#a8ffc4" opacity=".7" d="M44 290h4v6h-4zM102 268h4v6h-4zM156 288h4v6h-4zM210 280h4v6h-4zM270 292h4v6h-4zM318 280h4v6h-4zM362 262h4v6h-4zM420 284h4v6h-4zM474 270h4v6h-4z"/>
  </g>;
  return <g>
    <circle cx="270" cy="232" r="104" fill="#fff6d6" opacity=".55"/><circle cx="270" cy="232" r="82" fill="#fffbe8" opacity=".7"/>
    <path fill="#d08a4e" opacity=".75" d="M0 300 34 296 44 246 96 242 108 274 134 278 144 304H404L416 262 446 258 456 280 480 276 490 236 526 234 540 262V340H0Z"/>
    <path fill="#e5a560" d="M0 318Q90 278 190 302T390 296Q470 284 540 306V416H0Z"/>
    <path fill="#b9693a" d="M190 302Q250 316 300 348 380 360 430 340 320 322 250 304 215 298 190 302Z"/>
    <Strider x={318} y={247} s={.27}/><Strider x={378} y={240} s={.31}/><Strider x={446} y={236} s={.34}/>
    <path fill="#c67c43" d="M0 356Q130 322 270 350T540 338V416H0Z"/>
  </g>;
}

// The same outline as the arcade block, cut from other stone.
export function SkinBlock({skin}){
  return skin==='doomsday'
    ?<path d="M8 38 14 26 10 18 20 8M14 26 26 30" fill="none" stroke="#5dffa0" strokeWidth="1.8"/>
    :<path d="M3 13Q14 9 24 13T40 12M3 25Q12 29 22 25T40 26" fill="none" stroke="#8f4a26" strokeOpacity=".6" strokeWidth="1.8"/>;
}

// Side-panel pictures: Power, Signal and Matrix.
export function SkinPower({skin}){
  return <svg viewBox="0 0 88 22" fill="currentColor">
    {[12,44,76].map(x=><path key={x} transform={`translate(${x} 11)`} d={skin==='doomsday'
      ?'M-2 -10H2V-8H5V-5H7V3H10V6H-10V3H-7V-5H-5V-8H-2ZM-2 7H2V10H-2Z'
      :'M-4 -5H4V-4H5V4H4V5H-4V4H-5V-4H-4ZM-1 -10H1V-7H-1ZM-1 7H1V10H-1ZM-10 -1H-7V1H-10ZM7 -1H10V1H7ZM-8 -8H-6V-6H-8ZM6 -8H8V-6H6ZM-8 6H-6V8H-8ZM6 6H8V8H6Z'}/>)}
  </svg>;
}
export function SkinSignal({skin}){
  return <svg className="signal-bars" viewBox="0 0 88 30" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true">
    <path d={skin==='doomsday'?'M0 15H16L23 5 32 27 42 2 52 28 60 9 66 15H88'
      :'M2 8Q13 0 24 8T46 8T68 8T86 7M2 17Q13 9 24 17T46 17T68 17T86 16M2 26Q13 18 24 26T46 26T68 26T86 25'}/>
  </svg>;
}
export function SkinMatrix({skin}){
  return <div className="readout mail-matrix" aria-hidden="true"><svg viewBox="0 0 44 40">
    <path fill="currentColor" d="M7 6h1v5H7zM5 8h5v1H5zM36 31h1v5h-1zM34 33h5v1h-5zM39 7h1v1h-1zM5 31h1v1H5z"/>
    <g className="matrix-mail">{skin==='doomsday'
      ?<><circle cx="22" cy="20" r="15" fill="#35e07a" opacity=".3"/><g transform="translate(9.5 7.5) scale(.125)"><World/></g>
        <path fill="#0b2a20" stroke="#5dffa0" strokeWidth=".5" d="M7 28l3-1 1 3-3 1zM12 33l3-1 1 2-3 2z"/></>
      :<><circle cx="22" cy="19" r="13" fill="#ffcf74"/><path fill="#c67c43" d="M3 32Q12 27 22 31T41 30V35H3Z"/><Strider x={6} y={6} s={.135}/></>}
    </g>
  </svg></div>;
}
