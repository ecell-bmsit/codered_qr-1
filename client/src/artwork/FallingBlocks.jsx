import {useEffect,useState} from 'react';

// Column heights, bottom up. Leave the left ledge free for the village player.
const shapes=[[1,2,1],[2,1,1],[1,1,2],[1,1,1,1],[2,2],[1,3],[3,1],[3],[2]];
const colors=['#54e782','#3bd7a8','#91e55d'];
const ledge=[2,2,1,1,1,1,1,1,1,1,1,1,1];
const initial={
  stack:[[],[],[],[0,0],[0],[0]],
  shape:shapes[0],column:0,start:3,color:1,tick:5
};
const fall=22;

function nextPiece(stack,previous,random){
  // Fill a gap in the lowest row. Flat bases ensure no buried holes, so a
  // completed row is guaranteed within six drops and the stack stays low.
  const fits=[];
  for(const shape of shapes){
    for(let i=0;i<=stack.length-shape.length;i++){
      if(shape.every((_,j)=>!stack[i+j].length))fits.push({shape,column:i});
    }
  }
  const choices=fits.filter(p=>p.shape!==previous.shape);
  const available=choices.length?choices:fits;
  return {
    stack,...available[Math.floor(random*available.length)],
    color:(previous.color+1)%colors.length,start:1+Math.floor(random*6),tick:0
  };
}

function advance(state,random){
  const {tick,shape,column,color}=state;
  if(tick<fall)return {...state,tick:tick+1};
  if(tick===fall){
    const stack=state.stack.map((cells,i)=>{
      const height=shape[i-column];
      return height?Array(height).fill(color):cells;
    });
    return {...state,stack,tick:tick+1};
  }
  const rows=Math.min(...state.stack.map(c=>c.length));
  if(tick<fall+(rows?6:3))return {...state,tick:tick+1};
  return nextPiece(state.stack.map(c=>c.slice(rows)),state,random);
}

function tiles(heights){
  return heights.flatMap((height,x)=>Array.from({length:height},(_,y)=>[x,y]));
}

export function FallingBlocks({paused}){
  const [state,setState]=useState(initial);
  useEffect(()=>{
    if(paused)return;
    let timer;
    function sync(){
      clearInterval(timer);
      if(!document.hidden)timer=setInterval(()=>{
        const random=Math.random();
        setState(current=>advance(current,random));
      },110);
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener('visibilitychange',sync);
    };
  },[paused]);

  const {stack,shape,column,start,color,tick}=state;
  const turn=tick<7;
  const width=turn?Math.max(...shape):shape.length;
  const target=7+column;
  const x=Math.round(start+(target-start)*Math.min(1,tick/15));
  const y=Math.round(-10+350*tick/fall);
  const rows=Math.min(...stack.map(c=>c.length));
  return <g className="cab-blocks" color={colors[0]} opacity=".9">
    {tiles(ledge).map(([i,j])=>
      <use key={`${i}-${j}`} href="#cab-block" x={42*i-3} y={378-38*j}/>)}
    <g className="cab-stack" transform="translate(291 340)">
      {stack.map((cells,i)=>cells.map((shade,j)=>
        <use key={`${i}-${j}`} href="#cab-block" x={42*i} y={-38*j}
          color={colors[shade]} opacity={j<rows&&tick>fall+3 ? .3 : 1}/>))}
      {rows>0&&<rect className="cab-clear" width="252" height={rows*38} y={38-rows*38}
        fill="#edffc9" opacity={tick<=fall+3 ? .72 : .18}/>}
    </g>
    {tick<=fall&&<g className="cab-falling" color={colors[color]} opacity={tick<15 ? .62 : 1}
      transform={`translate(${42*Math.min(x,13-width)-3} ${y})`}>
      {tiles(shape).map(([i,j])=>
        <use key={`${i}-${j}`} href="#cab-block" x={42*(turn?j:i)} y={-38*(turn?shape.length-1-i:j)}/>)}
    </g>}
  </g>;
}
