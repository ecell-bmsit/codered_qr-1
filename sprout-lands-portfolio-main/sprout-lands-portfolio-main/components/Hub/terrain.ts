import type Phaser from 'phaser';
import {WORLD} from './world/worldData';

// Bake the landscape once at two world units per pixel. The collision map stays
// authoritative. Its tile atlas alpha also defines the coast and road curves.
export const unit=2;
export const width=WORLD.width*WORLD.tile/unit;
export const height=WORLD.height*WORLD.tile/unit;
const tile=WORLD.tile/unit;

export type Brush=CanvasRenderingContext2D;

export function layer(){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled=false;
  return ctx;
}
export function mask(scene:Phaser.Scene,key:string,data:readonly number[]){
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
export function polygon(c:Brush,color:string,...pts:number[]){
  c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
export function halo(c:Brush,x:number,y:number,r:number,color:string){
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=glow;c.fillRect(x-r,y-r,r*2,r*2);
}
