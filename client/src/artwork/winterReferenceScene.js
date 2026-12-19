/** The authored trace files preserve the source pixels, including their shading.
 * Decode once into offscreen canvases; only snow and light are animated per frame.
 */
const traceCache = new Map();
export async function loadTrace(name) {
  if (!traceCache.has(name)) {
    const request = fetch(`/assets/winter-traced/${name}.json`).then(async response => {
      if (!response.ok) throw new Error(`Could not load ${name} artwork`);
      const {width, height, runs} = await response.json();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      const pixels = context.createImageData(width, height);
      let offset = 0;
      for (let i = 0; i < runs.length; i += 2) {
        const count = runs[i], color = runs[i + 1];
        const red = color >>> 24, green = (color >>> 16) & 255;
        const blue = (color >>> 8) & 255, alpha = color & 255;
        for (let n = 0; n < count; n++) {
          pixels.data[offset++] = red;
          pixels.data[offset++] = green;
          pixels.data[offset++] = blue;
          pixels.data[offset++] = alpha;
        }
      }
      if (offset !== width * height * 4) throw new Error('Incomplete artwork trace');
      context.putImageData(pixels, 0, 0);
      return canvas;
    }).catch(error => { traceCache.delete(name); throw error; });
    traceCache.set(name, request);
  }
  return traceCache.get(name);
}

export const ROOM = {width:350, height:365};
const TV_SOURCE={x:139,y:184,width:76,height:55};
export function sceneLayout(width){
 const tvScale=2.6;
 const tv={x:width/2-TV_SOURCE.width*tvScale/2,y:158,scale:tvScale};
 return {tree:{x:8,y:13,scale:1.08},window:{x:width/2-75.6,y:27,scale:1.2},fireplace:{x:width-150,y:25,scale:1.18},tv,
 screen:{x:tv.x+7*tvScale,y:tv.y+10*tvScale,width:54*tvScale,height:31*tvScale,fontSize:5.8*tvScale},
 santa:{x:width*.265-33,y:266,width:66,height:66.99},reindeer:{x:width*.77-28,y:255,width:56,height:89.94}};
}
function repeatSample(ctx,source,sx,sy,sw,sh,x,y,width,height){
 ctx.save();ctx.beginPath();ctx.rect(x,y,width,height);ctx.clip();
 for(let ty=y;ty<y+height;ty+=sh)for(let tx=x;tx<x+width;tx+=sw)ctx.drawImage(source,sx,sy,sw,sh,tx,ty,sw,sh);
 ctx.restore();
}
const lampCache=new WeakMap();
function treeLamps(room){
 if(lampCache.has(room))return lampCache.get(room);
 const {data}=room.getContext('2d').getImageData(0,0,350,365),lamps=[];
 for(let y=55;y<242;y+=2)for(let x=17;x<118;x+=2){
  if(Math.abs(x-61)>(y-32)*.29)continue;
  const i=(y*350+x)*4;
  if(data[i]>170&&data[i+1]>125&&data[i+2]<170&&lamps.every(p=>Math.hypot(p[0]-x,p[1]-y)>9))lamps.push([x,y]);
 }
 lampCache.set(room,lamps);return lamps;
}
export function drawRoom(ctx,artwork,width,elapsed,reducedMotion){
 const {room,santa,reindeer}=artwork,l=sceneLayout(width),time=reducedMotion?0:elapsed;
 ctx.clearRect(0,0,width,365);ctx.imageSmoothingEnabled=false;
 // The reference objects are separate, full-detail layers distributed across the
 // desktop, rather than a portrait room surrounded by empty side panels.
 repeatSample(ctx,room,1,28,24,120,0,0,width,290);
 repeatSample(ctx,room,0,310,50,55,0,290,width,75);
 repeatSample(ctx,room,111,216,21,6,0,280,width,10);
 ctx.drawImage(room,70,308,235,57,width/2-160,310,320,77);
 // Tree and presents at the left edge.
 ctx.save();ctx.translate(l.tree.x,l.tree.y);ctx.scale(l.tree.scale,l.tree.scale);
 ctx.drawImage(room,0,18,112,218,0,0,112,218);
 ctx.drawImage(room,0,236,132,70,0,218,132,70);
 if(!reducedMotion){
  for(const [i,[x,y]] of treeLamps(room).entries()){
   const brightness=.5+.5*Math.sin(time*2.2+i*1.77);
   ctx.globalAlpha=.18+.65*brightness;
   ctx.fillStyle=brightness>.45?'#fff2ad':'#47351a';ctx.fillRect(x-1,y-19,3,3);
   if(brightness>.7){ctx.globalAlpha=(brightness-.7)*.45;ctx.fillStyle='#ffdb72';ctx.fillRect(x-3,y-21,7,7);}
  }
  ctx.globalAlpha=1;
 }
 ctx.restore();
 // The snowy window sits behind the television, centered independently.
 ctx.save();ctx.translate(l.window.x,l.window.y);ctx.scale(l.window.scale,l.window.scale);
 ctx.drawImage(room,111,30,126,153,0,0,126,153);
 if(!reducedMotion){ctx.save();ctx.beginPath();ctx.rect(26,16,80,130);ctx.clip();
  for(let i=0;i<40;i++){ctx.globalAlpha=.3+(i%4)*.14;ctx.fillStyle='#edf6ff';ctx.fillRect(Math.floor(27+(i*29.37+Math.sin(time*.3+i)*2)%77),Math.floor(16+(i*19.31+time*(6+i%4))%130),i%7===0?2:1,i%7===0?2:1);}
  ctx.restore();
 }
 ctx.restore();
 // Wreath, mantel, stockings, and brick fireplace occupy the right edge.
 ctx.save();ctx.translate(l.fireplace.x,l.fireplace.y);ctx.scale(l.fireplace.scale,l.fireplace.scale);
 ctx.drawImage(room,236,60,114,90,6,0,114,90);
 ctx.drawImage(room,230,150,120,147,0,90,120,147);
 if(!reducedMotion){
  // Animate the actual flame texture in thin rising columns. Vary height and
  // horizontal drift, then add ascending embers, all clipped inside the hearth.
  ctx.save();ctx.beginPath();ctx.rect(36,151,51,71);ctx.clip();ctx.fillStyle='#160b05';ctx.fillRect(36,151,51,71);
  for(let column=0;column<51;column+=3){
   const wave=Math.sin(time*5+column*.38)*4+Math.sin(time*8-column*.17)*2;
   const rise=66+wave,drift=Math.sin(time*3+column*.22)*1.1;
   ctx.drawImage(room,266+column,215,3,66,36+column+drift,221-rise,4,rise);
  }
  for(let i=0;i<8;i++){const phase=(time*(11+i%3)+i*9)%65;ctx.globalAlpha=(1-phase/65)*.8;ctx.fillStyle=i%2?'#ffdd74':'#ff8c39';ctx.fillRect(42+(i*13)%39+Math.sin(time+i)*2,219-phase,1,2);}
  ctx.restore();
 }
 ctx.restore();
 // Original furniture artwork, enlarged 2.6 times for the central countdown.
 ctx.drawImage(room,129,234,94,70,width/2-113,298,226,64);
 ctx.fillStyle='#081009';ctx.fillRect(width/2-31,302,121,17);
 ctx.drawImage(room,TV_SOURCE.x,TV_SOURCE.y,TV_SOURCE.width,TV_SOURCE.height,l.tv.x,l.tv.y,TV_SOURCE.width*l.tv.scale,TV_SOURCE.height*l.tv.scale);
 const screen=l.screen,glass=ctx.createLinearGradient(0,screen.y,0,screen.y+screen.height);
 glass.addColorStop(0,'#133b27');glass.addColorStop(.5,'#082319');glass.addColorStop(1,'#102b18');ctx.fillStyle=glass;ctx.fillRect(screen.x,screen.y,screen.width,screen.height);
 // Place the reference Santa and reindeer beside the main furniture.
 for(const [sprite,rect] of [[santa,l.santa],[reindeer,l.reindeer]]){
  ctx.fillStyle='rgba(19,9,6,.26)';ctx.beginPath();ctx.ellipse(rect.x+rect.width/2,rect.y+rect.height-1,rect.width*.42,2,0,0,Math.PI*2);ctx.fill();ctx.drawImage(sprite,rect.x,rect.y,rect.width,rect.height);
 }
 // Garland spans the whole room, including the former empty side space.
 repeatSample(ctx,room,8,0,300,24,0,0,width,24);
 if(!reducedMotion)for(let x=28,i=0;x<width;x+=39,i++){
  ctx.globalAlpha=.12+.4*(.5+.5*Math.sin(time*1.7+i));ctx.fillStyle='#ffe5a0';ctx.fillRect(x,19,2,3);
 }
 ctx.globalAlpha=1;
}
