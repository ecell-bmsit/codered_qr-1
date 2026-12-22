import type Phaser from 'phaser';
import {WORLD} from './world/worldData';
import {type Brush,unit,width,height,layer,mask,polygon,halo} from './terrain';

const rust='#843923',gold='#ffd684',teal='#255560',ink='#512537';

function horizon(c:Brush,rand:()=>number){
  const sky=c.createLinearGradient(0,0,0,164);
  sky.addColorStop(0,'#954451');sky.addColorStop(.5,'#ec7950');sky.addColorStop(1,'#ffc670');
  c.fillStyle=sky;c.fillRect(0,0,width,height);
  halo(c,100,74,90,'#ffe479c0');
  c.fillStyle='#fff3ad';c.beginPath();c.arc(100,74,33,0,Math.PI*2);c.fill();
  for(let i=0;i<36;i++){
    c.fillStyle=i%2?'#ffedbd66':'#d951422f';
    c.fillRect(rand()*width,rand()*100,rand()*90,1+rand()*2);
  }
  for(let row=0;row<2;row++){
    for(let x=-20;x<width;x+=10+rand()*36){
      const h=22+rand()*54,w=8+rand()*25,y=142+row*22;
      polygon(c,row?'#a64b39':'#d96945',x-w,y,x-9,y-h,x+3,y-h-3,x+8,y-h+9,x+w,y);
      polygon(c,row?'#843746':'#bb523b',x,y-h,x+4,y-h-2,x+9,y-h+11,x+w,y,x+8,y);
    }
  }
  // Long crests with a bright windward slope and a steep, shaded slip face.
  for(let row=0;row<16;row++){
    const y0=125+row*38;
    const slope=c.createLinearGradient(0,y0-22,0,y0+38);
    slope.addColorStop(0,'#ffb95b');slope.addColorStop(.35,'#d86b34');slope.addColorStop(1,'#8a3340');
    for(let x=0;x<width;x++){
      const wave=x*.019+row*2.4;
      const h=Math.round(15*Math.sin(wave)+6*Math.sin(wave*1.9));
      const y=y0+h;
      c.fillStyle=slope;c.fillRect(x,y,1,85);
      c.fillStyle='#72213c4f';c.fillRect(x,y,1,Math.max(1,10-h*.63));
      c.fillStyle='#ffc86b';c.fillRect(x,y,1,1);
    }
  }
  for(let i=0;i<1400;i++){
    c.fillStyle=i%3?'#ffd69d35':'#6f193938';
    c.fillRect(Math.floor(rand()*width),130+Math.floor(rand()*height),1+Math.floor(rand()*10),1);
  }
}

function plateau(c:Brush,shape:Brush,rand:()=>number){
  const rock=layer();
  rock.fillStyle='#582534';rock.fillRect(0,0,width,height);
  for(let x=0;x<width;){
    const w=2+Math.floor(rand()*12);
    rock.fillStyle=['#81322b','#92392e','#753036','#652732'][Math.floor(rand()*4)];
    rock.fillRect(x,0,w,height);rock.fillStyle='#b74a2d';rock.fillRect(x,0,1,height);x+=w;
  }
  rock.globalCompositeOperation='destination-in';rock.drawImage(shape.canvas,0,0);
  for(const dy of [24,12,4])c.drawImage(rock.canvas,0,dy);
  const sand=layer();
  sand.fillStyle='#f3b960';sand.fillRect(0,0,width,height);
  for(let i=0;i<380;i++){
    const x=rand()*width,y=rand()*height;
    halo(sand,x,y,14+rand()*50,i%3?'#fff09b58':'#c4562849');
    for(let j=0;j<8;j++){
      sand.fillStyle=j%2?'#ffe795a0':'#9c49243c';
      sand.fillRect(Math.round(x+rand()*40),Math.round(y+rand()*10),1+rand()*2,1);
    }
  }
  for(let i=0;i<110;i++){
    const x=rand()*width,y=rand()*height;
    for(let a=0;a<5;a++)for(let j=0;j<31;j++){
      const b=y+3*a+Math.sin(j*.18+a*.15)*3;
      sand.fillStyle=a===0?'#ffefa3ab':'#b64c2921';
      sand.fillRect(Math.floor(x+j*1.6+a*1.1),Math.round(b),2,1);
    }
  }
  sand.globalCompositeOperation='destination-in';sand.drawImage(shape.canvas,0,0);
  c.drawImage(sand.canvas,0,0);
}

function paving(c:Brush,shape:Brush,rand:()=>number){
  const p=layer();
  p.fillStyle='#a04d2c';p.fillRect(0,0,width,height);
  for(let y=0;y<height;y+=14){
    for(let x=y%28?-12:0;x<width;x+=24){
      p.fillStyle=['#d98443','#d2793f','#de8847','#cf7338'][Math.floor(rand()*4)];
      p.fillRect(x,y,23,13);p.fillStyle='#ffbc6b';p.fillRect(x+1,y,21,1);
      p.fillStyle='#9f492883';p.fillRect(x+22,y+1,1,12);
      if(rand()>.7){
        polygon(p,'#a04d2c',x,y,x+5,y,x,y+4);
        p.fillStyle='#f5aa66';p.fillRect(x+4,y+1,1,2);
      }
    }
  }
  // Shifting patches of sand partially bury the old causeway.
  for(let i=0;i<390;i++)halo(p,rand()*width,rand()*height,9+rand()*31,'#f3ac57ad');
  p.globalCompositeOperation='destination-in';p.drawImage(shape.canvas,0,0);
  shape.globalCompositeOperation='source-in';
  for(const [size,col] of [[4,rust],[3,gold],[2,'#97462c']] as const){
    shape.fillStyle=col;shape.fillRect(0,0,width,height);
    for(const [dx,dy] of [[size,0],[-size,0],[0,-size],[0,size]])c.drawImage(shape.canvas,dx,dy);
  }
  c.drawImage(p.canvas,0,0);
}

function sunCourt(c:Brush){
  c.save();c.translate(WORLD.spawn.x/unit,WORLD.spawn.y/unit+9);
  // Inlaid turquoise, red clay and brass on an octagonal sandstone plinth.
  function octagon(size:number,color:string){
    const b=Math.round(size*.42);
    polygon(c,color,-b,-size,b,-size,size,-b,size,b,b,size,-b,size,-size,b,-size,-b);
  }
  octagon(43,rust);octagon(41,gold);octagon(40,teal);octagon(35,gold);octagon(33,'#a9502b');
  for(let i=0;i<24;i++){
    c.fillStyle=i%3?'#6da69b':gold;c.fillRect(-1,-39,2,3);
    c.rotate(Math.PI/12);
  }
  for(let i=0;i<16;i++){
    const r=i%2?24:32;
    polygon(c,'#70332c',-5,-14,0,-r,5,-14);
    polygon(c,gold,-4,-14,0,-r+2,4,-14);
    polygon(c,'#df8c38',0,-14,0,-r+2,4,-14);
    c.rotate(Math.PI/8);
  }
  for(const [r,col] of [[17,ink],[15,gold],[13,teal],[10,'#32777b']] as const){
    c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  }
  c.restore();
}

function crossing(c:Brush,x:number,y:number){
  c.fillStyle=ink;c.fillRect(x-35,y-10,70,31);
  for(let i=-32;i<33;i+=8){
    c.fillStyle=rust;c.fillRect(x+i-4,y-13,8,26);
    c.fillStyle='#e7ab67';c.fillRect(x+i-4,y-13,7,25);
    c.fillStyle=gold;c.fillRect(x+i-4,y-13,1,25);
  }
  for(const d of [-1,1]){
    const b=y+13*d;
    c.fillStyle=ink;c.fillRect(x-36,b-2,72,4);
    c.fillStyle='#d59752';c.fillRect(x-36,b-1,72,1);
    for(const a of [-33,0,33]){
      c.fillStyle=rust;c.fillRect(x+a-4,b-7,8,10);
      c.fillStyle=teal;c.fillRect(x+a-3,b-7,6,8);
      c.fillStyle=gold;c.fillRect(x+a-4,b-8,8,2);
      c.fillStyle='#9dfcef';c.fillRect(x+a-1,b-5,2,4);
    }
  }
}

export function desertTerrain(scene:Phaser.Scene){
  const key='dune-plateau';
  if(!scene.textures.exists(key)){
    let seed=416;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tex=scene.textures.createCanvas(key,width,height)!;
    const c=tex.context;c.imageSmoothingEnabled=false;
    horizon(c,rand);
    plateau(c,mask(scene,'tiles-grass',WORLD.grass),rand);
    paving(c,mask(scene,'tiles-dirt',WORLD.dirt),rand);
    const hill=mask(scene,'tiles-hills',WORLD.hills);
    hill.globalCompositeOperation='source-atop';hill.fillStyle='#a35830d9';hill.fillRect(0,0,width,height);
    c.drawImage(hill.canvas,0,0);
    for(const o of WORLD.objects){
      const x=o.x/unit,y=o.y/unit;
      if(o.f==='bridge_h')crossing(c,x,y-12);
      if(o.f.startsWith('tree')||o.f.startsWith('bush')){
        const len=o.f.startsWith('tree')?37:14;
        polygon(c,'#8734284d',x-10,y,x+9,y,x+len,y+len*.39,x+len*.53,y+len*.46);
      }
    }
    for(const b of WORLD.buildings){
      const x=b.doorX/unit,y=b.doorY/unit;
      polygon(c,'#79373750',x-42,y-12,x+41,y-57,x+63,y+4,x+24,y+12,x-20,y+5);
      for(let i=0;i<4;i++){
        c.fillStyle=rust;c.fillRect(x-13-i*2,y+i*3,26+i*4,3);
        c.fillStyle=gold;c.fillRect(x-13-i*2,y+i*3,26+i*4,1);
      }
    }
    sunCourt(c);tex.refresh();
  }
  scene.add.image(0,0,key).setOrigin(0).setScale(unit).setDepth(-12);
}
