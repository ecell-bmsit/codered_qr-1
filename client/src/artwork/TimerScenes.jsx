import {memo} from 'react';

// Original scenery for the two full-screen timer designs. All of it is drawn here:
// the Bellkeeper and the last crew (doomsday), the sail-backed striders and the
// kite walker (desert). `spent` runs from 0 at 24 hours left to 1 at zero.

const noise=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const list=(n,make)=>Array.from({length:n},(_,i)=>make(i));

const EMBERS=list(46,i=>({
  left:`${noise(i)*100}%`,'--size':`${3+noise(i+50)*5}px`,'--drift':`${(noise(i+90)-.5)*22}vw`,
  animationDuration:`${7+noise(i+20)*9}s`,animationDelay:`${-noise(i+70)*16}s`
}));
const STARS=list(70,i=>({left:`${noise(i+200)*100}%`,top:`${noise(i+300)*55}%`,'--size':`${1.5+noise(i+400)*2.5}px`}));
const WIND=list(16,i=>({
  bottom:`${3+noise(i+500)*36}%`,'--size':`${12+noise(i+520)*22}vw`,opacity:.25+noise(i+540)*.4,
  animationDuration:`${5+noise(i+560)*7}s`,animationDelay:`${-noise(i+580)*12}s`
}));

// Towers with broken crowns. Lit windows are the few people still inside.
function skyline(seed,base,tall,width){
  let x=-20,path=`M-20 400`,lights=[];
  for(let i=seed;x<1620;i++){
    const w=width*(.6+noise(i)*.9),h=base+noise(i+33)*tall,y=400-h;
    const a=noise(i+66)*h*.22,b=noise(i+99)*h*.22,c=noise(i+12)*h*.12;
    path+=`V${y+a}L${x+w*.25} ${y+c}L${x+w*.42} ${y+a*.8}L${x+w*.7} ${y}L${x+w} ${y+b}`;
    for(let k=0;k<3;k++)if(noise(i*7+k)>.55)lights.push([x+w*(.2+noise(i+k*5)*.5),y+h*.35+noise(i*3+k)*h*.4]);
    x+=w;
    path+=`V${400-h*.42}h${width*.22}`;x+=width*.22;
  }
  return{path:`${path}V400Z`,lights};
}
const FAR=skyline(3,90,150,58),NEAR=skyline(41,50,150,92);

const DoomsdayBack=memo(function DoomsdayBack(){
  return <svg className="ts-clouds" viewBox="0 0 1600 560" preserveAspectRatio="none">
    <g fill="#04140f" opacity=".8">
      <path d="M-80 0H1680V150L1540 120 1430 196 1290 142 1170 210 1010 128 880 176 730 96 590 166 470 118 330 206 190 136 60 190-80 128Z"/>
    </g>
    <g fill="#0c4a33" opacity=".62">
      <path d="M-80 250 90 214 210 262 380 226 520 280 340 306 150 296-80 322ZM980 300 1160 262 1290 304 1470 250 1680 292V352L1450 336 1240 362 1090 338Z"/>
    </g>
  </svg>;
});

function BrokenWorld(){
  return <svg className="ts-world" viewBox="0 0 200 200">
    <defs>
      <radialGradient id="ts-halo"><stop offset=".6" stopColor="#35e07a" stopOpacity=".75"/><stop offset="1" stopColor="#35e07a" stopOpacity="0"/></radialGradient>
      <linearGradient id="ts-rock" x1=".1" y1="1" x2=".8" y2="0"><stop stopColor="#0f5a3a"/><stop offset=".45" stopColor="#0a2a20"/><stop offset="1" stopColor="#04140f"/></linearGradient>
    </defs>
    <circle cx="100" cy="100" r="136" fill="url(#ts-halo)"/>
    <path fill="url(#ts-rock)" d="M100 8 146 18 178 48 192 92 184 136 158 170 116 190 72 186 34 164 12 126 10 82 28 42 62 16Z"/>
    <path fill="#04140f" opacity=".55" d="M126 34 148 40 152 58 134 66 116 54ZM48 62 70 56 80 74 64 90 44 82ZM136 112 160 106 168 124 150 140 132 130Z"/>
    <path className="ts-cracks" fill="none" stroke="#7dffa6" strokeWidth="3.4" strokeLinejoin="bevel"
      d="M22 128 52 118 74 132 104 112 128 122 148 92 182 86M74 132 66 160 82 186M104 112 96 78 112 48 100 10M52 118 38 96 12 88M128 122 140 150 134 180"/>
    <path fill="#0a2a20" d="M-8 176 10 168 18 184 2 194ZM24 196 38 190 44 204 30 210ZM-22 146-10 142-6 154-18 158Z"/>
  </svg>;
}

// A giant of stone and iron with a furnace for a head, tolling the hours.
const Bellkeeper=()=><svg className="ts-figure ts-keeper" viewBox="0 0 170 260">
  <path fill="#03100c" d="M42 74 64 60H92L112 72 124 128 116 260H86L80 184 72 260H36L34 150 24 128Z"/>
  <path fill="#0a2a20" d="M42 74 64 60 70 120 60 184 36 172 34 150 24 128Z"/>
  <path fill="#03100c" d="M60 62 56 34 66 18H88L98 34 94 62Z"/>
  <path fill="#7dffa6" d="M64 38 70 28H84L90 38 86 54H68Z"/>
  <path stroke="#03100c" strokeWidth="4" d="M72 24V58M82 24V58"/>
  <path fill="#03100c" d="M62 20 52 4 70 14 77 0 84 14 102 4 92 20Z"/>
  <path fill="#03100c" d="M108 72 124 78 116 104 104 102ZM98 88 132 84 134 98 100 104Z"/>
  <path fill="none" stroke="#35e07a" strokeWidth="2.4" d="M56 84 66 108 58 138M100 92 92 128 102 160"/>
  <g className="ts-bell" transform="translate(28 -6)">
    <path fill="#03100c" d="M98 96H106V118H98Z"/>
    <path fill="#0f4a33" d="M102 112C120 112 122 134 124 150L132 166H72L80 150C82 134 84 112 102 112Z"/>
    <path fill="#3fc474" d="M102 112C120 112 122 134 124 150L132 166H120L112 148C112 132 110 118 102 112Z"/>
    <circle cx="102" cy="171" r="6" fill="#03100c"/>
  </g>
</svg>;

// Four builders on the rubble, one laptop between them. They are not done yet.
const LastCrew=()=><svg className="ts-figure ts-wide" style={{'--x':'74%','--y':'8.6vh','--h':'15vh'}} viewBox="0 0 220 110">
  <path fill="#d6ffe0" opacity=".3" d="M112 74 70 34H152Z"/>
  <g fill="#020a07">
    <path d="M20 110 26 60 20 44 30 34H42L50 46 48 78 54 110H42L37 84 32 110Z"/><circle cx="36" cy="24" r="10"/>
    <path d="M76 110V92L70 74 80 62H92L104 78 100 84 90 80V94L106 98V110Z"/><circle cx="88" cy="52" r="10"/>
    <path d="M150 110V92L156 74 146 62H134L122 78 126 84 136 80V94L120 98V110Z"/><path d="M128 52A10 10 0 0 1 148 52L152 62H128Z"/>
    <path d="M182 110 186 78 180 48 190 36H202L210 48 206 78 212 110H200L196 86 192 110ZM206 44 214 18 218 20 212 50Z"/><circle cx="196" cy="26" r="10"/>
  </g>
  <path fill="#e23b2e" d="M30 34H44L46 40 16 48-6 40 12 38Z"/>
  <path fill="#36c7b4" d="M190 36H203L204 42 180 48 164 42 178 40Z"/>
  <path fill="#ffe2a0" d="M103 72H121L124 86H100Z"/><path fill="#020a07" d="M98 86H126V90H98Z"/>
</svg>;

const Ruins=memo(function Ruins(){
  return <><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#0d5237" d={FAR.path}/>
    {FAR.lights.map(([x,y],i)=><path key={i} fill="#a8ffc4" opacity=".55" d={`M${x} ${y}h5v7h-5z`}/>)}
  </svg><Bellkeeper/><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#062419" d={NEAR.path}/>
    {NEAR.lights.map(([x,y],i)=><path key={i} fill="#d6ffe0" d={`M${x} ${y}h7v10h-7z`}/>)}
  </svg><LastCrew/><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#020a07" d="M0 330 70 316 120 336 210 308 290 334 400 322 470 340 560 326 640 312 760 320 850 308 960 318 1040 336 1150 320 1230 340 1340 312 1420 332 1510 306 1600 326V400H0Z"/>
  </svg></>;
});
const Embers=memo(()=><div className="ts-embers">{EMBERS.map((style,i)=><i key={i} style={style}/>)}</div>);

export function DoomsdayScene({spent}){
  return <div className="ts-scene" aria-hidden="true" style={{'--spent':spent}}>
    <DoomsdayBack/><BrokenWorld/><Ruins/><Embers/>
  </div>;
}

// Long-legged grazers that carry a ribbed sail for shade.
const Strider=({x,s})=><g transform={`translate(${x} ${200-200*s}) scale(${s})`}>
  <g stroke="#4a1f1c" strokeWidth="5" strokeLinecap="round" fill="none">
    {[52,72,112,132].map(leg=><path key={leg} className="ts-leg" d={`M${leg} 104 l${leg<90?-5:6} 46 l3 48`}/>)}
  </g>
  <path fill="#6b2c22" d="M36 100C40 80 70 74 96 78 124 76 148 82 152 100 146 116 116 120 92 118 62 120 42 116 36 100Z"/>
  <path fill="#6b2c22" d="M144 90 172 58 170 46 186 40 206 50 188 60 162 104Z"/>
  <path fill="#e8b45f" d="M46 84C50 40 84 10 128 14 146 36 148 64 140 82 110 72 76 74 46 84Z"/>
  <path fill="none" stroke="#a8552c" strokeWidth="3" d="M62 80C66 50 88 26 126 16M88 77C92 54 106 32 128 16M114 77C116 58 122 36 129 16"/>
  <path fill="#66d6c4" d="M96 96h9v14h-9z"/>
</g>;

const Caravan=()=><svg className="ts-caravan" viewBox="0 0 560 200">
  <Strider x={0} s={.62}/><Strider x={160} s={.8}/><Strider x={340} s={1}/>
</svg>;

const KiteWalker=()=><svg className="ts-figure" style={{'--x':'80%','--y':'calc(var(--land)*.3)','--h':'calc(var(--land)*.72)'}} viewBox="0 0 150 200">
  <g className="ts-kite">
    <path fill="none" stroke="#fff0cf" strokeWidth="1.6" d="M52 116Q88 84 112 40"/>
    <path fill="#66d6c4" d="M88 6 138 14 124 58Z"/><path fill="#2a8d86" d="M88 6 124 58 108 30Z"/>
    <path fill="none" stroke="#e8483c" strokeWidth="4" strokeLinejoin="round" d="M124 58 134 72 124 82 136 96"/>
  </g>
  <path fill="#33141d" d="M30 200 34 150 28 128 38 112H52L60 126 58 150 74 200Z"/>
  <path fill="#b5472c" d="M36 114H53L60 128 57 150 66 178 44 170 26 186 32 150 28 128Z"/>
  <path fill="#33141d" d="M34 104C34 90 56 90 56 104L54 116H36Z"/><path fill="#ffd98a" d="M47 101h9v5h-9z"/>
  <path fill="none" stroke="#33141d" strokeWidth="5" strokeLinecap="round" d="M52 124 60 118 53 113"/>
  <path fill="#b5472c" d="M36 112 6 122-10 114 4 134 32 124Z"/>
</svg>;

const Dunes=memo(function Dunes(){
  return <><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#b5603a" opacity=".75" d="M0 120 90 116 110 58 190 54 214 96 262 98 280 130 470 140V400H0ZM1130 140 1230 126 1252 40 1300 34 1320 70 1392 66 1404 22 1470 26 1496 110 1600 116V400H1130Z"/>
    <path fill="#dd9450" d="M0 168Q180 116 360 138T760 126Q980 104 1180 146T1600 134V400H0Z"/>
    <path fill="#a9512f" d="M360 138Q470 146 560 196 700 236 900 226 640 176 520 139 430 130 360 138ZM1180 146Q1290 164 1360 214 1480 240 1600 232V168Q1400 128 1180 146Z"/>
  </svg><Caravan/><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#eaa85e" d="M0 214Q240 132 470 180 700 250 940 214 1130 170 1290 184 1460 206 1600 172V400H0Z"/>
    <path fill="#8f3f2a" d="M330 164Q430 172 520 240 640 300 820 300 960 268 1290 184 1120 330 760 400H380Q470 260 330 164Z"/>
  </svg><KiteWalker/><svg className="ts-land" viewBox="0 0 1600 400" preserveAspectRatio="none">
    <path fill="#c9743c" d="M0 300Q300 236 620 306T1160 288Q1400 252 1600 300V400H0Z"/>
    <path fill="#6d2c26" d="M620 306Q800 344 980 326 1090 314 1160 288 1110 360 900 400H0V372Q380 380 620 306Z"/>
  </svg></>;
});
const Night=memo(()=><div className="ts-night">{STARS.map((style,i)=><i key={i} style={style}/>)}</div>);
const Wind=memo(()=><div className="ts-wind">{WIND.map((style,i)=><i key={i} style={style}/>)}</div>);

export function DesertScene({spent}){
  return <div className="ts-scene" aria-hidden="true" style={{'--spent':spent}}>
    <div className="ts-dusk" style={{opacity:spent}}/><Night/><div className="ts-sun"/><Dunes/><div className="ts-shade"/><Wind/>
  </div>;
}
