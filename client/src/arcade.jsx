import {Link,NavLink} from 'react-router-dom';

const ICONS={
  gamepad:<><path d="M8 6h8q4 0 5 5l1 6q0 4-4 2l-4-4h-4l-4 4q-4 2-4-2l1-6q1-5 5-5Z"/><path d="M6 11h4m-2-2v4m7-1h1m1-2h1"/></>,
  wifi:<><path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0"/><circle cx="12" cy="20" r="1" fill="currentColor"/></>,
  mail:<><rect x="2" y="4.5" width="20" height="15" rx="2"/><path d="m3 6 9 7 9-7"/></>,
  pass:<><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16q3-5 6 0M14 10h5m-5 4h3"/></>,
  home:<path d="M2 12 12 3l10 9M5 10v11h14V10M10 21v-7h4v7"/>,
  back:<path d="M10 5 3 12l7 7M3 12h18"/>,
  village:<path d="m1 14 7-7 7 7M3 12v9h10v-9M8 21v-5M11 9l5-6 7 8M21 9v12h-8M17 13v2"/>,
  flag:<path d="M5 21V4c5-5 9 5 15 0v10c-6 5-10-5-15 0"/>,
  trophy:<path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-5 1h10"/>,
  menu:<path d="M3 6h18M3 12h18M3 18h18"/>,
  repo:<><circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="8" r="2.2"/><path d="M6 7.2v9.6M18 10.2c0 4-6 3.3-12 5.3"/></>,
  schedule:<><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14.5h3M8 17h6"/></>,
  map:<><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.3"/></>,
  help:<><path d="M4 10v4a1.5 1.5 0 0 0 1.5 1.5H8l6 4v-15l-6 4H5.5A1.5 1.5 0 0 0 4 10Z"/><path d="M17.5 9a4 4 0 0 1 0 6"/></>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></>,
  timer:<><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4.2l2.8 1.8M9.5 2.8h5"/></>,
  exit:<path d="M14 4.5H6.5A1.5 1.5 0 0 0 5 6v12a1.5 1.5 0 0 0 1.5 1.5H14M10 12h10M16.5 8.5 20 12l-3.5 3.5"/>,
  arrow:<path d="M5 12h14M13 6l6 6-6 6"/>,
  scan:<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/>,
  edit:<path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4"/>,
  people:<><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.5c1.8.9 3 2.9 3 5.5"/></>,
  seat:<><path d="M6 11V7.5A2.5 2.5 0 0 1 8.5 5h7A2.5 2.5 0 0 1 18 7.5V11"/><path d="M5 11h14v5H5z"/><path d="M7 16v3M17 16v3"/></>
};

export function Icon({name}){
  return <svg className="arc-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>;
}

export const EVENT_TOOLS=[
  {to:'/repository',icon:'repo',label:'Project Repository',short:'Repo'},
  {to:'/seating',icon:'seat',label:'Seating',short:'Seating'},
  {to:'/campus-map',icon:'map',label:'Campus Map',short:'Map'},
  {to:'/operations',icon:'help',label:'Help & announcements',short:'Help'}
];

export const eventName="Codered'26";

export function ArcadeBar({logout}){
  return <header className="arc-bar">
    <Link className="arc-brand" to="/" aria-label={eventName+" participant home"}><span className="arc-brand-mark" aria-hidden="true">CR</span><span className="arc-brand-name">{eventName}</span></Link>
    <nav className="arc-nav" aria-label="Event tools">
      {EVENT_TOOLS.map(tool=><NavLink key={tool.to} to={tool.to} className="arc-nav-btn"><Icon name={tool.icon}/><span className="arc-nav-full">{tool.label}</span><span className="arc-nav-short" aria-hidden="true">{tool.short}</span></NavLink>)}
    </nav>
    <div className="arc-bar-actions">
      {logout&&<button type="button" className="arc-ghost" onClick={logout}><Icon name="exit"/><span>Log out</span></button>}
    </div>
  </header>;
}

export function Readout({label,children,busy}){
  return <div className="arc-readout"><dt>{label}</dt><dd aria-busy={busy||undefined}>{children}</dd></div>;
}

const SPRITE=['....pppp...','...pppppp..','..pppppppp.','..iiiiiiii.','..isisssi..','..isssssi..','...gggggg..','..gggpgggg.','.igggggggi.','...gg..gg..','...ii..ii..'];
const SPRITE_FILL={p:'#ee3fa6',i:'#150a36',s:'#d6fbd7',g:'#1f8a4f'};
const SKYLINE=[2,2,1,1,3,3,2,2,2,1,1,2,4,4,3,1,1,2,2,3,3,3,1,2,2,5,5,4,2,1,1,2,3,3,2,2,1,1,4,4,4,2,2,1,3,3,2,1,1,2,2,3,5,5,3,2,2,1,1,2];
const CELL=28;

export function PixelScene(){
  const rows=Math.max(...SKYLINE);
  return <div className="arc-scene" aria-hidden="true">
    <svg className="arc-skyline" width={SKYLINE.length*CELL} height={rows*CELL} viewBox={`0 0 ${SKYLINE.length} ${rows}`} shapeRendering="crispEdges">
      {SKYLINE.flatMap((height,x)=>Array.from({length:height},(_,y)=><rect key={`${x}-${y}`} x={x} y={rows-y-1} width="1" height="1"/>))}
    </svg>
    <svg className="arc-sprite" viewBox="0 0 11 11" shapeRendering="crispEdges">
      {SPRITE.flatMap((row,y)=>[...row].map((cell,x)=>cell==='.'?null:<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={SPRITE_FILL[cell]}/>))}
    </svg>
  </div>;
}

export function ControlDeck(){
  return <svg className="arc-deck" viewBox="0 0 400 96" aria-hidden="true">
    <path d="M24 70 78 34h244l54 36v18H24Z" fill="#2160d4"/>
    <path d="M24 70h352v18H24Z" fill="#1b49ad"/>
    <ellipse cx="124" cy="58" rx="36" ry="11" fill="#5a2fc2"/>
    <path d="M124 56 112 22" stroke="#d6fbd7" strokeWidth="6" strokeLinecap="round"/>
    <circle cx="111" cy="18" r="11" fill="#8ef5a6"/>
    <ellipse cx="236" cy="60" rx="30" ry="10" fill="#5a2fc2"/>
    <path d="M216 40v16c0 4 9 7 20 7s20-3 20-7V40Z" fill="#2fae5f"/>
    <ellipse cx="236" cy="40" rx="20" ry="7" fill="#8ef5a6"/>
    <ellipse cx="312" cy="62" rx="24" ry="8" fill="#5a2fc2"/>
    <path d="M296 48v12c0 3 7 6 16 6s16-3 16-6V48Z" fill="#a81a72"/>
    <ellipse cx="312" cy="48" rx="16" ry="6" fill="#ee3fa6"/>
  </svg>;
}
