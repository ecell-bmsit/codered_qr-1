import type Phaser from 'phaser';
import {WORLD} from './world/worldData';

// Bake the landscape once at two world units per pixel. The collision map stays
// authoritative. Its tile atlas alpha also defines the coast and road curves.
const unit=2;
const width=WORLD.width*WORLD.tile/unit;
const height=WORLD.height*WORLD.tile/unit;
const tile=WORLD.tile/unit;
const ink='#0a1020',jade='#60ffbb',brass='#caac71';
type Brush=CanvasRenderingContext2D;

function layer(){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled=false;
  return ctx;
}
function mask(scene:Phaser.Scene,key:string,data:readonly number[]){
  const ctx=layer();
  const src=scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const cols=src.width/16;
  data.forEach((id,i)=>{
    if(id<0)return;
    ctx.drawImage(src,id%cols*16,Math.floor(id/cols)*16,16,16,
      i%WORLD.width*tile,Math.floor(i/WORLD.width)*tile,tile,tile);
  });
  return ctx;
}
function polygon(c:Brush,color:string,...pts:number[]){
  c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
function halo(c:Brush,x:number,y:number,r:number,color:string){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
}
function eclipse(c:Brush,x:number,y:number,r:number){
  halo(c,x,y,r*2.8,'#7effcc97');
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#12162b';c.fill();
  c.lineWidth=2;c.strokeStyle='#bbffde';c.stroke();
  halo(c,x+r*.72,y-r*.7,14,'#e4ffcfff');
}

function skyline(c:Brush,rand:()=>number){
  const sky=c.createLinearGradient(0,0,0,height);
  sky.addColorStop(0,'#15223d');sky.addColorStop(.32,'#116967');
  sky.addColorStop(.68,'#13484e');sky.addColorStop(1,'#090b1e');
  c.fillStyle=sky;c.fillRect(0,0,width,height);
  for(let i=0;i<105;i++){
    halo(c,rand()*width,rand()*height,30+rand()*60,i%2?'#6effc324':'#120f3633');
  }
  for(let i=0;i<800;i++){
    c.fillStyle=i%6?'#95f7e260':'#fff2bc';c.fillRect(rand()*width,rand()*height,1,1);
  }
  eclipse(c,94,78,29);
  // Ridges of the lower city recede into emerald fog beneath the playable plateau.
  for(let row=0;row<6;row++){
    const base=148+row*105;
    for(let x=-10;x<width;x+=9+Math.floor(rand()*20)){
      const w=5+Math.floor(rand()*11),y=base-Math.floor(rand()*58);
      const stone=row%2?'#122333':'#112b39';
      c.fillStyle=stone;c.fillRect(x-w,y,w*2,base-y+35);
      polygon(c,stone,x-w-2,y,x,y-12-w*1.6,x+w+2,y);
      polygon(c,'#254456',x-w,y,x,y-12-w*1.6,x-2,y);
      c.fillStyle='#38606a';c.fillRect(x-w,y+1,2,base-y);
      c.fillStyle=rand()<.26?'#edbd7080':'#43dbb880';
      for(let j=y+4;j<base;j+=7)for(let k=x-w+4;k<x+w-1;k+=5){
        if(rand()>.46)c.fillRect(k,j,1,3);
      }
    }
    const fog=c.createLinearGradient(0,base-54,0,base+75);
    fog.addColorStop(0,'#10837e00');fog.addColorStop(.69,'#287777');fog.addColorStop(1,'#28777700');
    c.fillStyle=fog;c.fillRect(0,base-54,width,130);
  }
}

function stone(c:Brush,road:boolean,rand:()=>number){
  const colors=road?['#425768','#475f69','#4e636e','#465966','#48616d']:['#292e45','#30384e','#2f3648','#2c3446'];
  c.fillStyle=road?'#263545':'#22293b';c.fillRect(0,0,width,height);
  const h=road?13:21;
  for(let y=0;y<height;y+=h){
    for(let x=-Math.floor(rand()*20);x<width;){
      const w=road?17+Math.floor(rand()*12):28+Math.floor(rand()*17);
      c.fillStyle=colors[Math.floor(rand()*colors.length)];c.fillRect(x+1,y+1,w-1,h-1);
      c.fillStyle=road?'#b2cfcc42':'#a1bdd61a';c.fillRect(x+2,y+1,w-3,1);
      c.fillStyle='#080e211f';c.fillRect(x+1,y+h-2,w-2,2);
      if(rand()<.27){
        let a=x+4+Math.floor(rand()*(w-10));
        for(let j=0;j<h*.6;j++){a+=rand()>.65?1:-1;c.fillRect(a,y+j,1,1);}
      }
      x+=w;
    }
  }
  if(!road){
    for(let i=0;i<370;i++){
      const x=rand()*width,y=rand()*height;
      halo(c,x,y,8+rand()*25,i%3?'#0a172e68':'#13846448');
      for(let j=0;j<14;j++){
        c.fillStyle=j%3?'#42766775':'#10142b88';
        c.fillRect(Math.floor(x+rand()*19),Math.floor(y+rand()*10),2,2);
      }
    }
    for(let i=0;i<62;i++){
      let x=rand()*width,y=rand()*height;
      c.beginPath();c.moveTo(x,y);
      for(let j=0;j<7;j++){x+=rand()*15-5;y+=rand()*12-4;c.lineTo(x,y);}
      c.strokeStyle='#0c1526';c.lineWidth=3;c.stroke();
      c.strokeStyle='#3cc49d99';c.lineWidth=.85;c.stroke();
    }
  }
}

// A broken brass compass marks the meeting point of the four routes.
function plaza(c:Brush){
  c.save();c.translate(WORLD.spawn.x/unit,WORLD.spawn.y/unit+7);
  const ring=(radius:number,color:string,size:number)=>{
    c.beginPath();c.arc(0,0,radius,0,2*Math.PI);c.lineWidth=size;c.strokeStyle=color;c.stroke();
  };
  ring(49,ink,4);ring(49,brass,1);
  c.fillStyle='#172438';c.fill();
  ring(46,'#487a76',2);ring(39,'#9c875e',1);ring(31,'#335358',12);
  for(let i=0;i<32;i++){
    if(i)c.rotate(Math.PI/16);
    c.fillStyle=i%4===0?jade:'#907b5c';c.fillRect(-1,-45,2,i%4===0?5:3);
    if(i%4)continue;
    const tip=i%8?30:41;
    polygon(c,'#9d8758',-8,-12,0,-tip,0,-13);
    polygon(c,'#e5c888',0,-13,0,-tip,8,-12);
    polygon(c,'#112235',-3,-14,0,-tip+7,3,-14);
  }
  ring(20,ink,6);ring(19,jade,1);ring(14,brass,2);
  halo(c,0,0,29,'#50ffb86e');c.restore();
}

function bridge(c:Brush,x:number,y:number){
  for(let i=-36;i<36;i+=8){
    c.fillStyle=ink;c.fillRect(x+i,y-15,8,30);
    c.fillStyle='#586478';c.fillRect(x+i+1,y-14,7,28);
    c.fillStyle='#818a95';c.fillRect(x+i+1,y-14,1,28);
  }
  for(const d of [-1,1]){
    const b=y+d*14;
    c.fillStyle=ink;c.fillRect(x-37,b-3,74,6);
    c.fillStyle=brass;c.fillRect(x-37,b-2,74,1);
    c.fillStyle='#23bb99';c.fillRect(x-37,b,74,1);
    for(const j of [-34,0,34]){
      c.fillStyle=ink;c.fillRect(x+j-3,b-5,7,8);
      c.fillStyle=jade;c.fillRect(x+j-1,b-4,3,3);
      halo(c,x+j,b-2,10,'#56ffd38f');
    }
  }
}

export function citadelTerrain(scene:Phaser.Scene){
  const key='doom-citadel-floor';
  if(!scene.textures.exists(key)){
    let seed=2026;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tex=scene.textures.createCanvas(key,width,height)!;
    const c=tex.context;
    c.imageSmoothingEnabled=false;
    skyline(c,rand);
    const land=mask(scene,'tiles-grass',WORLD.grass);
    const road=mask(scene,'tiles-dirt',WORLD.dirt);
    const face=layer();
    // Extrude the coastline into a shadowed cliff, then cap it with stone.
    face.fillStyle=ink;face.fillRect(0,0,width,height);
    for(let x=0;x<width;x+=4){
      face.fillStyle=['#171f34','#233044','#152139','#303850'][Math.floor(rand()*4)];
      face.fillRect(x,0,3,height);
    }
    face.globalCompositeOperation='destination-in';face.drawImage(land.canvas,0,0);
    c.drawImage(face.canvas,0,26);c.drawImage(face.canvas,0,13);
    function surface(shape:Brush,roadway:boolean){
      const fill=layer();
      stone(fill,roadway,rand);
      fill.globalCompositeOperation='destination-in';fill.drawImage(shape.canvas,0,0);
      const outline=layer();
      outline.drawImage(shape.canvas,0,0);outline.globalCompositeOperation='source-in';
      for(const [size,color] of [[4,ink],[3,roadway?'#ac936b':'#47717c'],[2,'#253248']] as const){
        outline.fillStyle=color;outline.fillRect(0,0,width,height);
        for(const [dx,dy] of [[-size,0],[size,0],[0,size],[0,-size]])c.drawImage(outline.canvas,dx,dy);
      }
      c.drawImage(fill.canvas,0,0);
    }
    surface(land,false);surface(road,true);
    const hill=mask(scene,'tiles-hills',WORLD.hills);
    hill.globalCompositeOperation='source-atop';hill.fillStyle='#26344bdf';hill.fillRect(0,0,width,height);
    c.drawImage(hill.canvas,0,0);
    for(const o of WORLD.objects){
      if(o.f==='chicken_house')halo(c,o.x/unit,o.y/unit,24,'#63ffba73');
      if(o.f==='bridge_h')bridge(c,o.x/unit,o.y/unit-12);
      if(o.f.startsWith('tree')||o.f.startsWith('bush')){
        halo(c,o.x/unit,o.y/unit,28,'#080a1abc');
      }
    }
    for(const b of WORLD.buildings){
      const x=b.doorX/unit,y=b.doorY/unit;
      for(let i=0;i<4;i++){
        c.fillStyle=ink;c.fillRect(x-13-i*2,y+i*3,26+i*4,3);
        c.fillStyle='#87989d';c.fillRect(x-13-i*2,y+i*3,26+i*4,1);
      }
      halo(c,x,y,28,'#42ffc689');
    }
    plaza(c);
    // Pools of light fall on the stone below the watchtowers.
    for(const o of WORLD.objects){
      if(o.f.startsWith('tree'))halo(c,o.x/unit,o.y/unit-4,26,'#23f3b335');
    }
    tex.refresh();
  }
  scene.add.image(0,0,key).setOrigin(0).setScale(unit).setDepth(-12);
}
