import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ProgramPanel,ProgramTabs} from '../Program';

const common=floor=>[
  [`${floor}-left`,floor===2?'BSN AUDITORIUM':'TEACHERS CABIN',floor===2?'common':'office',20,150,80,300,true],[`${floor}-bottom`,floor===2?'BSN AUDITORIUM':'TEACHERS CABIN',floor===2?'common':'office',100,370,280,80],
  [`${floor}-lift-l`,'LIFT','lift',100,180,50,50],[`${floor}-wash-l`,'WASHROOM','washroom',100,100,80,80],[`${floor}-stair-l`,'STAIRS','stairs',180,50,100,100,false,'×'],
  [`${floor}-stair-m`,'STAIRS','stairs',680,450,60,80],[`${floor}-water`,'WATER','water',1000,150,50,50],[`${floor}-stair-r`,'STAIRS','stairs',1050,50,100,100,false,'×'],
  [`${floor}-wash-r`,'WASHROOM','washroom',1150,120,80,50],[`${floor}-lift-r`,'LIFT','lift',1150,170,80,50],
];
const rooms={
  2:[[201,'201','classroom',280,150,120,80],[202,'202','classroom',400,150,100,80],[203,'203','classroom',500,150,100,80],[204,'204','classroom',600,150,100,80],[205,'205','classroom',700,150,100,80],[206,'206','classroom',800,150,200,80],[210,'210','classroom',380,370,300,80],[209,'209','classroom',740,370,100,80],[208,'208','classroom',840,370,100,80],['2-office','OFFICE','office',940,370,290,80],['2-place','PLACEMENT OFFICE','office',1230,180,80,270,true]],
  3:[[301,'301 · Niveus Solutions','classroom',280,150,120,80],[302,'302 · Agnes','classroom',400,150,100,80],[303,'303 · Cassette Labs and Galent','classroom',500,150,100,80],[304,'304 · Unisys','classroom',600,150,100,80],[305,'305 · XP Robotics','classroom',700,150,100,80],[306,'ARYABHATA LAB · 306','lab',800,150,200,80],[310,'RATAN TATA LAB · 310','lab',380,370,300,80],[309,'309 · MyStartupWave','classroom',740,370,100,80],[308,'308 · Thinks Robotics and Sahasranshu Technologies','classroom',840,370,100,80],['3-office','TEACHERS OFFICE','office',940,370,290,80],['3-place','PLACEMENT OFFICE','office',1230,180,80,270,true]],
  4:[[401,'401 · Girls Common Room','common',280,150,140,80],[402,'402 · CHILL ROOM','common',420,150,100,80],[403,'403 · E-Cell Team Room','lab',520,150,150,80],['4-apj','APJ ABDUL KALAM LAB','lab',670,150,270,80],[413,'413','classroom',940,150,80,80],[410,'410 · Unisys Track','lab',380,370,300,80],[409,'409 · STORAGE','storage',740,370,100,80],[408,'408 · Boys Common Room','common',840,370,120,80],['4-office','TEACHERS OFFICE','office',960,370,270,80],['4-lab','LAB','lab',1230,180,80,270,true]],
};
const fills={lab:'#ffd0cf',classroom:'#d8ebff',washroom:'#bfeef3',stairs:'#e6e9ef',lift:'#d9dce4',office:'#ffe8a7',common:'#e5d6ff',storage:'#d6d8dc',water:'#8edcf3'};

const views=[['all','Whole floor','0 0 1350 560'],['west','West wing','0 40 520 520'],['centre','Centre','400 40 560 520'],['east','East wing','860 40 490 520'],['key','Key']];
const ordinal=floor=>floor===2?'nd':floor===3?'rd':'th';

function FloorPlan({floor,viewBox}){const data=[...common(floor),...rooms[floor]];return <div className="map-frame"><svg className="campus-map" viewBox={viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby="map-title map-description"><title id="map-title">CodeRed venue, floor {floor}</title><desc id="map-description">Room, lift, washroom, water and stair locations. A red cross marks blocked stairs.</desc><defs><pattern id="map-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#c8d4e2" strokeWidth="1"/></pattern><pattern id="stairs" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 3H12M0 9H12" stroke="#8893a3" strokeWidth="1"/></pattern></defs><rect width="1350" height="560" fill="url(#map-grid)"/><path className="map-corridor" d="M180 230H1150V370H180z"/><text className="corridor-label" x="665" y="307">MAIN CORRIDOR</text>{data.map(([id,label,type,x,y,w,h,vertical,mark])=><g key={id} className={floor===3&&type==='classroom'?'map-room map-room-evaluation':'map-room'}><rect x={x} y={y} width={w} height={h} rx="3" fill={type==='stairs'?'url(#stairs)':fills[type]||'#edf0f4'}/><foreignObject x={x} y={y} width={w} height={h}><div className={vertical?'vertical':''}>{label}</div></foreignObject>{mark&&<text className="blocked" x={x+w/2} y={y+h/2+14}>{mark}</text>}</g>)}</svg></div>}

export function CampusMap({homePath='/',title='Campus map',hideBack=false}={}){
  const [floor,setFloor]=useState(2);
  const [view,setView]=useState(()=>matchMedia('(max-aspect-ratio: 1/1)').matches?'west':'all');
  const active=views.find(([id])=>id===view);
  return <main className="shell campus-map-page program-fit">
    <header><div><h1>{title}</h1></div>{!hideBack&&<Link to={homePath}>Back to hub</Link>}</header>
    <ProgramTabs label="Choose floor" value={String(floor)} onChange={value=>setFloor(Number(value))}
      tabs={[2,3,4].map(value=>({id:String(value),label:`${value}${ordinal(value)} floor`}))}/>
    <ProgramPanel id={String(floor)} className="map-panel">
      <div className="program-chips" role="group" aria-label="Map view">
        {views.map(([id,label])=><button key={id} type="button" aria-pressed={id===view} onClick={()=>setView(id)}>{label}</button>)}
      </div>
      {view==='key'?<section className="map-legend" aria-label="Map legend">{Object.entries({classroom:'Classroom / hall',lab:'Lab',common:'Common room',office:'Office',washroom:'Washroom',water:'Water',stairs:'Stairs'}).map(([type,label])=><span key={type}><i style={{background:fills[type]}}/>{label}</span>)}<span><b>×</b>Blocked access</span></section>
        :<FloorPlan floor={floor} viewBox={active[2]}/>}
    </ProgramPanel>
  </main>;
}
