const mint='#98fec4',pink='#ff63ab',cream='#fff7de',ink='#150c32',gold='#ffc661',blue='#75daff';
const colors=[pink,gold,mint,blue,'#ba94ff','#ff895d','#f3ef83','#71ffd9'];
const symbols=['♥','★','◆','☀','♠','♫','▲','●'];
let grid;
function background(ctx){
  if(!grid){
    grid=document.createElement('canvas');
    grid.width=grid.height=400;
    const bg=grid.getContext('2d');
    bg.fillStyle=ink;
    bg.fillRect(0,0,400,400);
    bg.fillStyle='#513870';
    for(let i=0;i<400;i++)bg.fillRect(i%20*20,Math.floor(i/20)*20,1,1);
  }
  ctx.drawImage(grid,0,0);
}
export function draw(ctx,s,preview=false){
  function box(x,y,w,h,color){
    ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);
  }
  function tile(x,y,w,h,color){
    box(x+4,y,w-8,h,color);box(x,y+4,w,h-8,color);
  }
  function text(str,x,y,size,color){
    ctx.font='bold '+size+'px "Portal Pixel",sans-serif';ctx.fillStyle=color;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,x,y);
  }
  background(ctx);
  if(s.id==='snake'){
    s.body.forEach((cell,i)=>{
      const x=cell%20*20,y=Math.floor(cell/20)*20;
      box(x+1,y+1,18,18,i?i%2?mint:'#60d695':cream);
      if(i===0){box(x+4,y+5,4,5,ink);box(x+12,y+5,4,5,ink);}
    });
    const x=s.food%20*20,y=Math.floor(s.food/20)*20;
    tile(x,y+3,18,16,pink);box(x+9,y,6,4,mint);box(x+4,y+6,4,4,cream);
  }else if(s.id==='memory'){
    s.deck.forEach((value,i)=>{
      const x=i%4*100+6,y=Math.floor(i/4)*100+6;
      const shown=s.pairs.has(i)||s.flipped.includes(i)||(preview&&[1,4,7,10,13].includes(i));
      tile(x,y,88,88,i===s.cursor?cream:'#65529b');
      tile(x+4,y+4,80,80,shown?colors[value]:'#3a2664');
      text(shown?symbols[value]:'?',x+44,y+45,44,shown?ink:'#b8a2ec');
    });
  }else if(s.id==='dodge'){
    for(let i=0;i<50;i++)box(i*139%400,(i*87+s.time*(i%3+1)*25)%400,2,3,i%2?cream:'#9e83c4');
    const rocks=preview?[{x:70,y:80,r:23},{x:165,y:174,r:17},{x:315,y:112,r:27},{x:280,y:245,r:18}]:s.rocks;
    for(const {x,y,r} of rocks){
      box(x-4,y-r-28,8,32,'#813c68');box(x-10,y-r-12,20,22,pink);
      tile(x-r,y-r,Math.round(r*2),Math.round(r*2),gold);
      box(x-9,y-8,10,9,'#cd6260');box(x+4,y+4,6,6,'#cd6260');
    }
    const x=s.player,y=preview?300:356;
    box(x-6,y+11,12,12+Math.floor(s.time*18)%3*4,pink);
    box(x-3,y+11,6,10,gold);box(x-18,y,36,12,blue);box(x-10,y-10,20,25,cream);
    box(x-5,y-20,10,12,cream);box(x-5,y-7,10,10,'#6157df');
  }else{
    const pong=s.id==='pong';
    if(pong){
      for(let x=0;x<400;x+=25)box(x,198,14,4,'#67538d');
      tile((preview?266:s.cpu)-42,24,84,12,pink);
    }else for(const b of s.bricks){
      box(b.x,b.y,44,21,colors[b.c%colors.length]);
      box(b.x,b.y,44,3,'#ffffff70');
    }
    tile((preview?136:s.player)-42,364,84,12,mint);
    const x=preview?208:s.x,y=preview?222:s.y;
    for(let i=4;i>0;i--)box(x-s.vx*i*.033-4,y-s.vy*i*.033-4,8,8,'#ffffff'+(65-i*13));
    tile(x-7,y-7,14,14,cream);
  }
}
