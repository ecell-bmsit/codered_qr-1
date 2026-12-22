// All positions use a 400 x 400 board. The UI advances it in fixed 1/120 s steps.
export const games=[
  {id:'snake',name:'Snake',color:'#98fec4',goal:'Eat the pink fruit. Avoid the walls and your tail.',keys:'Swipe or use the arrow keys to turn.'},
  {id:'pong',name:'Ping Pong',color:'#ff76b8',goal:'You play at the bottom. First to 5 wins against the computer.',keys:'Drag across the court or use left and right.'},
  {id:'bricks',name:'Brick Breaker',color:'#ffc661',goal:'New rows keep coming. Break bricks until you drop the ball or the wall reaches you.',keys:'Drag the paddle or use left and right.'},
  {id:'dodge',name:'Meteor Dodge',color:'#75daff',goal:'Fly through the meteor shower. Each rock you dodge earns a point.',keys:'Drag your ship or use left and right.'},
  {id:'memory',name:'Memory Match',color:'#cca4ff',goal:'Find all eight pairs in as few turns as possible.',keys:'Tap two cards or use the arrows and Enter.'}
];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const directions={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
function ball(s){
  s.x=200;s.y=280;s.vx=Math.random()<.5?-145:145;s.vy=-230;s.wait=.55;
}
function row(s){
  for(const b of s.bricks)b.y+=26;
  for(let i=0;i<8;i++)s.bricks.push({x:10+i*48,y:36,c:s.rows});
  s.rows++;s.next=Math.max(5,10-s.time*.03);
}
function rock(y){
  return {x:22+Math.random()*356,y,r:14+Math.random()*7,speed:95+Math.random()*50};
}
export function createGame(id){
  const s={id,score:0,end:'',time:0,player:200};
  if(id==='snake'){
    s.body=[210,209,208,207,187,167,147,146,145];s.food=155;s.dir='right';s.queue=[];s.tick=0;
  }else if(id==='memory'){
    s.deck=Array.from({length:16},(_,i)=>i%8);
    for(let i=15;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [s.deck[i],s.deck[j]]=[s.deck[j],s.deck[i]];
    }
    s.flipped=[];s.pairs=new Set();s.cursor=0;s.wait=0;
  }else if(id==='dodge'){
    s.rocks=[rock(45),rock(-85),rock(-215)];s.spawn=2;
  }else{
    ball(s);s.cpu=200;s.opponent=0;s.bricks=[];s.rows=0;
    for(let i=0;i<4;i++)row(s);
  }
  return s;
}

export function input(s,key){
  if(s.end)return;
  if(s.id==='snake'){
    if(!directions[key]||s.queue.length>=2)return;
    const last=s.queue.at(-1)||s.dir;
    if(Math.abs(directions[key][0])!==Math.abs(directions[last][0]))s.queue.push(key);
  }else if(s.id==='memory'){
    if(directions[key]){
      const [dx,dy]=directions[key];
      s.cursor=clamp(s.cursor%4+dx,0,3)+4*clamp(Math.floor(s.cursor/4)+dy,0,3);
      return;
    }
    if(typeof key==='number')s.cursor=key;
    if(s.wait||s.pairs.has(s.cursor)||s.flipped.includes(s.cursor))return;
    s.flipped.push(s.cursor);
    if(s.flipped.length===2){
      s.score++;
      const [a,b]=s.flipped;
      if(s.deck[a]===s.deck[b]){
        s.pairs.add(a).add(b);s.flipped=[];
        if(s.pairs.size===16)s.end='All pairs found!';
      }else s.wait=.75;
    }
  }else if(typeof key==='number')s.player=clamp(key,s.id==='dodge'?19:42,s.id==='dodge'?381:358);
}

function advanceSnake(s,dt){
  s.tick+=dt;
  const interval=Math.max(.075,.18-s.score*.005);
  if(s.tick<interval)return;
  s.tick-=interval;
  if(s.queue.length)s.dir=s.queue.shift();
  const [dx,dy]=directions[s.dir],head=s.body[0];
  const x=head%20+dx,y=Math.floor(head/20)+dy,next=y*20+x;
  if(x<0||x>=20||y<0||y>=20||s.body.slice(0,-1).includes(next)){
    s.end='Game over';return;
  }
  s.body.unshift(next);
  if(next!==s.food){s.body.pop();return;}
  s.score++;
  if(s.body.length===400){s.end='Board cleared!';return;}
  do{s.food=Math.floor(Math.random()*400)}while(s.body.includes(s.food));
}

function advanceBall(s,dt){
  const pong=s.id==='pong';
  if(pong){
    const target=s.vy<0?s.x:200;
    s.cpu=clamp(s.cpu+clamp(target-s.cpu,-185*dt,185*dt),42,358);
  }
  if(s.wait>0){s.wait-=dt;return;}
  s.x+=s.vx*dt;s.y+=s.vy*dt;
  if(s.x<7||s.x>393){s.x=clamp(s.x,7,393);s.vx*=-1;}
  if(s.vy>0&&s.y>=357&&s.y<=367&&Math.abs(s.x-s.player)<48){
    s.y=357;
    const speed=Math.min(480,Math.hypot(s.vx,s.vy)+12);
    s.vx=(s.x-s.player)*speed/57;
    if(Math.abs(s.vx)<45)s.vx=s.vx<0?-45:45;
    s.vy=-Math.sqrt(speed*speed-s.vx*s.vx);
  }
  if(pong){
    if(s.vy<0&&s.y<=43&&s.y>=33&&Math.abs(s.x-s.cpu)<48){
      s.y=43;s.vy*=-1;
    }
    if(s.y<-7||s.y>407){
      if(s.y<0)s.score++;else s.opponent++;
      if(s.score===5)s.end='You win!';
      else if(s.opponent===5)s.end='Computer wins';
      else ball(s);
    }
    return;
  }
  if(s.y<7){s.y=7;s.vy=Math.abs(s.vy);}
  if(s.y>407){
    s.end='Game over';return;
  }
  s.next-=dt;
  if(s.next<=0||!s.bricks.length)row(s);
  if(s.bricks.some(b=>b.y>=322)){s.end='The wall reached you';return;}
  const i=s.bricks.findIndex(b=>s.x>b.x-7&&s.x<b.x+51&&s.y>b.y-7&&s.y<b.y+28);
  if(i<0)return;
  const [b]=s.bricks.splice(i,1);
  const prev=s.x-s.vx*dt;
  if(prev<=b.x-7||prev>=b.x+51)s.vx*=-1;else s.vy*=-1;
  s.score++;
}

export function step(s,dt,axis=0){
  if(s.end)return;
  s.time+=dt;
  if(s.id==='snake')return advanceSnake(s,dt);
  if(s.id==='memory'){
    if(s.wait>0){
      s.wait=Math.max(0,s.wait-dt);
      if(!s.wait)s.flipped=[];
    }
    return;
  }
  if(axis)input(s,s.player+axis*dt*345);
  if(s.id!=='dodge')return advanceBall(s,dt);
  s.spawn-=dt;
  if(s.spawn<=0){s.rocks.push(rock(-24));s.spawn=Math.max(.32,.8-s.time*.01);}
  for(const r of s.rocks){
    r.y+=dt*(r.speed+Math.min(230,s.time*4));
    if(Math.hypot(r.x-s.player,r.y-356)<r.r+12){s.end='Game over';return;}
    if(r.y>400+r.r)s.score++;
  }
  s.rocks=s.rocks.filter(r=>r.y<=400+r.r);
}
