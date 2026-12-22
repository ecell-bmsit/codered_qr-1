import type Phaser from 'phaser';

// The portal renders this same-origin frame with the authenticated player's choice.
const selected = import.meta.env.MODE === 'portal' && typeof window !== 'undefined' && window.parent !== window
  ? window.frameElement?.getAttribute('data-world') : null;
export const theme = selected === 'dune' || selected === 'doom' ? selected : 'default';
export const alternate = theme !== 'default';
const desert = theme === 'dune';
export const palette = desert
  ? {dark:0x452417,shade:0x914724,mid:0xca7640,light:0xffc578,glow:0x92f9fc,water:0x76b6a8}
  : {dark:0x101327,shade:0x26314a,mid:0x526179,light:0xaab9bd,glow:0x6affbd,water:0x29645f};
const {dark,shade,mid,light,glow}=palette;
const hex=(color:number)=>'#'+color.toString(16).padStart(6,'0');

// Match the existing four facing directions and four animation frames per direction.
export function playerSheet(){
  const c=document.createElement('canvas');
  c.width=c.height=192;
  const ctx=c.getContext('2d')!;
  const cloak=desert?0x8c452a:0x075447;
  const fold=desert?0xd88b49:0x13a579;
  const trim=desert?0xf9d08a:0xd8ae54;
  const line=0x181629;
  for(let row=0;row<4;row++)for(let f=0;f<4;f++){
    ctx.save();
    ctx.translate(f*48+24,row*48+34);
    if(row===3)ctx.scale(-1,1);
    const side=row>1,walk=f===2?1:f===3?-1:0;
    const rect=(x:number,y:number,w:number,h:number,color:number)=>{
      ctx.fillStyle=hex(color);ctx.fillRect(x,y,w,h);
    };
    ctx.fillStyle='#100c2344';ctx.fillRect(-8,-2,16,3);
    for(const foot of [-1,1]){
      const dx=side?walk*foot*3:foot*3;
      rect(dx-2,-6,4,6-(walk===foot?2:0),line);
      rect(dx-1,-5,2,2,mid);
    }
    ctx.translate(0,f===1||f===3?1:0);
    for(let y=0;y<11;y++){
      const w=5+Math.floor(y/3),x=side?Math.floor(y/3):0;
      rect(x-w-1,-15+y,w*2+2,1,line);
      rect(x-w,-15+y,w*2,1,cloak);
      rect(x-w+2,-15+y,1,1,fold);
    }
    if(row!==1){
      const dx=side?-4:0;
      rect(dx-4,-14,8,10,line);rect(dx-3,-12,6,5,shade);
      rect(dx-3,-8,6,1,trim);rect(dx-1,-9,2,2,glow);
    }
    for(const k of side?[1]:[-1,1]){
      const x=side?-1+walk:k*6-2;
      rect(x,-14,4,7,line);rect(x,-14,4,3,trim);rect(x+1,-11,2,3,mid);
    }
    // Wrapped desert hood or riveted half-helm with a split crest.
    rect(-6,-24,12,11,line);rect(-8,-21,16,7,line);
    rect(-4,-25,8,2,line);rect(-5,-23,10,9,fold);rect(-7,-20,14,6,cloak);
    rect(-4,-24,8,2,trim);rect(-6,-22,12,2,fold);
    if(row!==1){
      const x=side?-7:-5,w=side?7:10;
      rect(x,-20,w,7,line);
      rect(x+1,-19,w-2,5,desert?0x543329:0x899cac);
      rect(x,-18,w,2,line);
      rect(x+1,-18,2,1,glow);if(!side)rect(x+7,-18,2,1,glow);
      if(!desert){
        rect(x+1,-20,w-2,1,0xe1ecdb);rect(x+(side?1:4),-17,2,4,0xe1ecdb);
        rect(x+2,-15,1,2,line);
      }else{
        rect(x,-15,w,2,trim);rect(x+2,-14,6,2,fold);
        rect(6,-15,5,2,cloak);rect(10,-16+walk,3,2,fold);
      }
    }else{rect(-4,-21,1,6,fold);rect(-2,-12,4,4,trim);rect(-1,-11,2,2,glow);}
    if(!desert){
      for(const k of [-1,1]){rect(5*k-1,-26,2,6,trim);rect(6*k-1,-27,2,3,trim);}
      rect(-1,-23,2,3,glow);
    }
    ctx.restore();
  }
  return c.toDataURL();
}

export function ground(scene:Phaser.Scene,key:string){
  const id=theme+'-'+key;
  if(scene.textures.exists(id))return id;
  const src=scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const tex=scene.textures.createCanvas(id,src.width,src.height)!;
  const ctx=tex.context;
  ctx.drawImage(src,0,0);
  const image=ctx.getImageData(0,0,src.width,src.height),d=image.data;
  const road=key==='tiles-dirt',cliff=key==='tiles-hills';
  const base=desert?(road?[198,113,57]:cliff?[151,77,44]:[242,182,103])
    :(road?[65,99,101]:cliff?[33,38,63]:[53,61,85]);
  for(let i=0;i<d.length;i+=4){
    const l=(d[i]+2*d[i+1]+d[i+2])/4;
    const delta=(l-165)*(cliff ? .75 : .44);
    for(let j=0;j<3;j++)d[i+j]=base[j]+delta;
  }
  ctx.putImageData(image,0,0);tex.refresh();
  return id;
}

export function landmark(scene:Phaser.Scene,x:number,y:number,h:number,index:number){
  const g=scene.add.graphics().setPosition(x,y).setScale(h/56).setDepth(y);
  const r=(x:number,y:number,w:number,h:number,c:number)=>g.fillStyle(c).fillRect(x,y,w,h);
  g.fillStyle(dark,.35).fillEllipse(3,-2,34,8);
  if(desert&&index%3===0){
    for(let i=0;i<32;i++){
      const a=Math.round(3*Math.sin(i/14));
      r(a-2,-i,5,2,shade);r(a+1,-i,2,1,i%5?mid:light);
    }
    for(let k=-3;k<=3;k++)for(let i=0;i<15;i++){
      const a=Math.round(k*i*.45),b=Math.round(i*i*.11-2*i+Math.abs(k)*i*.18);
      r(a,-33+b,4,5,0x334b3c);r(a,-34+b,3,3,0x73935b);
    }
  }else if(desert){
    for(const [a,b,w] of [[-14,24,11],[4,30,10],[-8,45,14]]){
      for(let i=0;i<b;i++){
        const cut=Math.floor(i/14);
        r(a+cut,-i,w-cut,1,shade);r(a+cut,-i,w-4-cut,1,i%9===0?light:mid);
      }
      r(a+3,-b,6,2,light);
    }
  }else if(index%3===1){
    // Ruined arch with a suspended keystone.
    for(const a of [-13,6]){
      const top=a<0?40:33;
      r(a-1,-top,10,top,dark);r(a,-top,6,top-2,shade);
      r(a,-top,2,top-2,mid);
      for(const b of [-5,-12,-top]){r(a-2,b,12,3,mid);r(a-2,b,12,1,light);}
      r(a+3,-26,1,10,glow);
    }
    for(let i=0;i<5;i++){
      r(-13+i*2,-40-i,8,4,mid);r(6-i,-34-i*2,6,4,shade);
    }
    g.fillStyle(glow).fillTriangle(-3,-32,3,-32,0,-23);
    g.fillStyle(0x159981).fillTriangle(-3,-32,3,-32,0,-36);
    for(let j=1;j<=3;j++)g.fillStyle(glow,.055).fillCircle(0,-30,j*4);
    r(-5,-4,11,4,shade);r(-3,-6,5,3,mid);
  }else if(index%3===2){
    // Wind-bent, dark cypress trees break up the skyline.
    r(-3,-16,6,16,dark);r(-2,-14,1,13,mid);
    for(let i=0;i<5;i++){
      const half=16-i*3,base=-9-i*7,lean=i-2;
      g.fillStyle(0x0d1b2b).fillTriangle(lean-half,base,lean+half,base-3,lean+3,base-18);
      g.fillStyle(0x175151).fillTriangle(lean-half,base-3,lean+2,base-7,lean+3,base-18);
      g.fillStyle(0x3a8977).fillTriangle(lean-half,base-3,lean-half+5,base-6,lean+3,base-18);
      r(lean+2,-14-i*7,1,2,glow);
    }
  }else{
    for(const [a,b] of [[-12,25],[10,31],[0,51]]){
      for(let i=0;i<b;i++){
        const w=Math.min(6,Math.ceil((b-i)/3));
        r(a-w,-i,w*2,1,dark);r(a-w+1,-i,w,1,shade);
        if(i>b-18)r(a,-i,1,1,glow);
      }
      r(a-5,-9,10,2,mid);
    }
    r(-3,-26,6,6,glow);r(-2,-25,4,4,0x16886a);
  }
}

// Four distinct facades share the original door centers and collision footprints.
export function fortress(scene:Phaser.Scene,x:number,y:number,width:number,height:number,n:number){
  const g=scene.add.graphics().setPosition(x,y).setScale(2).setDepth(y);
  const w=Math.floor(width/4),h=Math.floor(height/2);
  const r=(x:number,y:number,w:number,h:number,c:number)=>g.fillStyle(c).fillRect(x,y,w,h);
  g.fillStyle(dark,.38).fillEllipse(2,0,2*w+6,10);
  const top=n===4?Math.max(24,h-12):h-12;
  for(let i=0;i<top;i++){
    const edge=w-(desert?Math.floor(i*.22):2);
    r(-edge,-i,2*edge,1,dark);r(-edge+2,-i,2*edge-6,1,shade);
    r(-edge+3,-i,edge+2,1,mid);
    if(desert)r(-edge+2,-i,2,1,light);
  }
  for(const k of [-1,1]){
    const a=k*(w-10),b=top+(n===2?8:n===3?k*6:0);
    r(a-7,-b,14,b,dark);r(a-6,-b+1,10,b-2,shade);r(a-5,-b+1,4,b-3,mid);
    if(!desert){
      g.fillStyle(dark).fillTriangle(a-9,-b,a+9,-b,a,-b-17);
      g.fillStyle(mid).fillTriangle(a-7,-b,a,-b,a,-b-14);
      r(a,-b-16,1,12,glow);
    }else{
      r(a-8,-b,16,3,light);r(a-5,-b-6,10,6,mid);
    }
    for(let j=9;j<b-7;j+=11){r(a-4,-j,7,5,dark);r(a-3,-j,3,4,glow);}
  }
  const band=n===4?top-4:top-14;
  r(-w+16,-band,2*w-32,4,dark);
  r(-w+16,-band,2*w-32,1,light);
  if(desert){
    g.fillStyle(light).fillCircle(0,-top,n===4?6:10);
    r(-w+14,-top,2*w-28,5,mid);r(-w+14,-top,2*w-28,1,light);
    for(let j=-w+18;j<w-15;j+=6)r(j,-top+5,3,6,dark);
  }else{
    g.fillStyle(dark).fillTriangle(-w+12,-top+10,w-12,-top+10,0,-top-10);
    r(-3,-top,6,6,glow);r(-1,-top-4,2,14,glow);
  }
  if(n!==4){
    const banner=desert?0x903428:0x06634f;
    for(const side of [-1,1]){
      const a=side*(w-21);
      r(a-4,-band+5,9,19,banner);
      r(a-4,-band+5,1,18,light);
      g.fillStyle(banner).fillTriangle(a-4,-band+24,a+5,-band+24,a,-band+29);
      if(desert)g.fillStyle(light).fillCircle(a,-band+12,3);
      else g.fillStyle(glow).fillTriangle(a-3,-band+10,a+3,-band+10,a,-band+18);
    }
    if(!desert){
      for(let i=0;i<4;i++)g.fillStyle(glow,.06).fillCircle(0,-top+3,6+3*i);
    }
  }
  if(!desert){
    // Cut-stone buttresses, recessed slits and metal door surrounds.
    for(const side of [-1,1]){
      const a=side*(w-10);
      for(const dy of [4,17,29]){
        r(a-8,-dy,16,3,dark);r(a-8,-dy,16,1,0x958560);
      }
      if(n===4)continue;
      const inner=side*17;
      r(inner-2,-27,5,27,dark);
      r(inner-2,-28,2,27,mid);
      r(inner-3,-5,8,4,shade);
      r(inner-3,-5,8,1,0xa59570);
      r(inner-2,-24,1,13,0x31c497);
      for(let j=0;j<3;j++){
        const a=side*(22+j*5);
        r(a,-15,2,8,dark);
        r(a,-14,1,4,j%2?0xf8c97a:0x66d6ab);
      }
    }
  }
  const door=n===4?14:21;
  r(-10,-door-2,20,door+2,light);r(-9,-door-1,18,door+1,dark);
  r(-7,-door+1,14,door-1,shade);r(-6,-door+3,12,door-3,dark);
  r(-1,-door+2,2,door-2,glow);r(-11,-1,22,2,mid);
  for(const a of [-13,11])r(a,-door+3,2,door-6,glow);
}

// All props reuse existing scenery footprints. No new blockers or interaction zones.
const residents = new Map([
  ['600,672','sentinel'], ['941,659','keeper'], ['936,816','scout'],
  ['398,528','scout'], ['1363,672','sentinel'], ['547,1104','keeper']
]);

export function villageDecor(scene:Phaser.Scene,x:number,y:number){
  if(x===844 && y===617){
    standard(scene,x+25,y-3);
    return true;
  }
  const role=residents.get(x+','+y);
  if(!role)return false;
  // Leave space for the wider welcome board beside the plaza sentinel.
  const offset=x===600&&y===672 ? -19 : 0;
  const g=scene.add.graphics().setPosition(x+offset,y-3).setDepth(y).setScale(2.5);
  if(x>800)g.setScale(-2.5,2.5);
  const r=(a:number,b:number,w:number,h:number,c:number)=>g.fillStyle(c).fillRect(a,b,w,h);
  const ink=0x171626,metal=desert?0xffd695:0xb6cdcb;
  const guard=role==='sentinel',keeper=role==='keeper';
  const cloth=desert?(guard?0x893825:keeper?0x276064:0x5e3f46)
    :(guard?0x38456a:keeper?0x065846:0x57265f);
  const edge=desert?(guard?0xea7150:keeper?0x56958d:0xb57652)
    :(guard?0x778cad:keeper?0x19ab83:0xad62bd);
  g.fillStyle(ink,.34).fillEllipse(0,0,21,5);
  // Boots, split coat, shoulder pieces and belt.
  for(const a of [-5,2])r(a,-5,4,5,ink);
  for(let i=0;i<11;i++){
    const w=5+Math.floor(i/4);
    r(-w-1,i-14,2*w+2,1,ink);
    r(-w,i-14,2*w,1,cloth);
    r(1-w,i-14,1,1,edge);
    r(w-2,i-14,1,1,edge);
  }
  r(-2,-13,4,9,ink);r(-5,-9,11,2,ink);r(-1,-9,3,2,metal);
  for(const a of [-8,5]){
    r(a,-14,4,8,ink);r(a,-14,4,3,guard?metal:edge);
    r(a+1,-10,2,3,mid);
  }
  // Each silhouette has a different headdress and a piece of equipment.
  r(-6,-22,13,9,ink);r(-4,-24,9,2,ink);
  r(-5,-21,11,7,cloth);r(-3,-23,8,3,edge);
  r(-2,-20,8,5,ink);
  if(desert){
    r(-6,-21,13,2,keeper?edge:metal);
    r(-4,-23,8,2,guard?cloth:metal);
    r(-3,-16,10,2,guard?edge:metal);
    r(-7,-17,3,5,edge);r(-10,-13,5,2,cloth);
    if(keeper){r(-3,-25,6,2,cloth);r(1,-22,2,3,glow);}
  }else{
    r(-5,-22,11,2,metal);r(-3,-20,2,5,mid);
    r(0,-16,6,2,metal);r(2,-17,1,4,light);
    if(guard){
      for(const a of [-6,5]){r(a,-26,2,6,ink);r(a,-25,1,5,glow);}
      r(-2,-24,5,2,metal);
    }else if(keeper){
      r(-3,-25,6,3,cloth);r(-2,-26,4,1,edge);
      r(-3,-22,8,2,edge);r(1,-23,2,3,glow);
    }else{
      r(-8,-21,3,6,edge);r(-9,-19,5,2,metal);
    }
  }
  r(0,-18,2,1,glow);r(4,-18,2,1,glow);
  if(guard){
    r(9,-25,2,25,ink);r(9,-24,1,21,metal);
    g.fillStyle(desert?0x8f3921:0x095446).fillTriangle(9,-24,9,-18,1,-22);
    g.fillStyle(glow).fillTriangle(8,-25,12,-25,10,-30);
    r(7,-10,4,2,edge);
    r(-9,-12,8,8,ink);r(-8,-11,6,6,mid);r(-6,-10,2,4,glow);
  }else if(keeper){
    r(4,-10,9,2,metal);r(6,-12,5,2,ink);
    g.fillStyle(glow,.18).fillCircle(10,-15,6);
    g.fillStyle(glow).fillCircle(10,-15,3);
    r(9,-17,2,2,0xffffff);
  }else{
    r(-10,-14,4,9,ink);r(-9,-13,2,6,edge);
    r(-3,-13,11,5,ink);r(-2,-12,9,3,metal);
    r(0,-11,2,1,cloth);r(5,-12,1,3,shade);
    r(-2,-7,1,3,metal);
  }
  return true;
}

function standard(scene:Phaser.Scene,x:number,y:number){
  const g=scene.add.graphics().setPosition(x,y).setDepth(y);
  const w=desert?46:54,trim=desert?0xffcf76:0x75ffc1;
  const ink=desert?0x502019:0x0c1521;
  const cloth=desert?0x83351f:0x084837;
  g.fillStyle(dark,.32).fillEllipse(0,0,56,9);
  g.fillStyle(ink).fillRect(-5,-55,10,55).fillRect(-18,-6,36,6);
  g.fillStyle(mid).fillRect(-3,-10,6,10).fillRect(-14,-5,28,3);
  g.fillStyle(ink).fillRect(-w,-51,w*2,33).fillTriangle(-w,-18,w,-18,0,-6);
  g.fillStyle(cloth).fillRect(-w+3,-48,w*2-6,28).fillTriangle(-w+3,-20,w-3,-20,0,-9);
  g.fillStyle(trim).fillRect(-w-2,-52,2*w+4,3);
  for(const a of [-w,w]){
    g.fillStyle(ink).fillCircle(a,-51,5);
    g.fillStyle(trim).fillCircle(a,-51,3);
    g.fillRect(a<0?a+4:a-6,-46,2,24);
  }
  if(desert){
    g.fillStyle(ink).fillCircle(0,-51,12);
    g.fillStyle(trim).fillCircle(0,-51,9);
    g.fillStyle(cloth).fillTriangle(-11,-47,1,-54,11,-47);
    g.fillStyle(trim).fillTriangle(-26,-20,-10,-25,9,-20).fillTriangle(-5,-20,12,-24,26,-20);
  }else{
    g.fillStyle(ink).fillTriangle(-15,-50,15,-50,0,-65);
    g.fillStyle(trim).fillTriangle(-8,-51,8,-51,0,-61);
    g.fillStyle(ink).fillTriangle(-4,-51,4,-51,0,-56);
    g.fillStyle(trim).fillTriangle(-7,-20,7,-20,0,-13);
  }
  scene.add.text(x,y-34,desert?'DUNE':'DOOMSDAY',{
    fontFamily:'PressStart2P, monospace',fontSize:desert?'15px':'11px',
    color:hex(desert?0xffefc9:0xc6ffe0)
  }).setLetterSpacing(desert?3:0).setResolution(2).setOrigin(.5).setShadow(0,2,hex(ink),0,false,true).setDepth(y+.1);
}

export function atmosphere(scene:Phaser.Scene,w:number,h:number){
  const detail=scene.add.graphics().setDepth(-8);
  // Long low dune crests or inset conduits beneath the walkable plaza.
  for(let i=0;i<35;i++){
    const a=(i*223)%w,b=(i*479)%h;
    if(desert){
      for(let j=0;j<50;j++){
        const rise=Math.round(14*Math.sin(Math.PI*j/50));
        detail.fillStyle(0x994920,.1).fillRect(a+j*3,b-rise,3,rise);
        detail.fillStyle(light,.55).fillRect(a+j*3,b-rise,3,2);
      }
    }else{
      detail.lineStyle(2,glow,.12).beginPath().moveTo(a,b).lineTo(a+38,b).lineTo(a+56,b+18).lineTo(a+88,b+18).strokePath();
      detail.fillStyle(glow,.22).fillRect(a-3,b-3,6,6);
    }
  }
  for(let i=0;i<290;i++){
    const x=i*313%w,y=i*157%h;
    if(desert){
      for(let j=0;j<6;j++)detail.fillStyle(0xffda8b,.33).fillRect(x+j*6,y+Math.round(4*Math.sin(j*.6+i)),7,2);
    }else{
      detail.fillStyle(glow,.13).fillRect(x,y,10,2).fillRect(x+9,y-6,2,8);
    }
  }
  const dust=scene.add.graphics().setDepth(95000);
  const draw=(time:number)=>{
    dust.clear();
    for(let i=0;i<300;i++){
      const x=desert?(i*313+time*.064)%w:i*313%w+8*Math.sin(i+time*.002);
      const y=desert?i*157%h+5*Math.sin(i+time*.001):h-(i*157+time*.02)%h;
      dust.fillStyle(desert?0xffedb5:glow,.36+.22*Math.sin(i+time*.002)).fillRect(x,y,desert?13:3,2);
    }
  };
  scene.events.on('update',draw);
  scene.events.once('shutdown',()=>scene.events.off('update',draw));
}

// Replace decorative flowers and crop tops without changing the object layer.
export function scatter(scene:Phaser.Scene,x:number,y:number,flat:boolean,kind:string){
  const g=scene.add.graphics().setPosition(x,y).setDepth(flat?-5:y);
  const size=kind.startsWith('bush')||kind==='sunflower'?1.5:.85;
  g.setScale(size);
  const seed=Math.abs(Math.round(x+3*y));
  g.fillStyle(dark,.25).fillEllipse(3,0,24,6);
  if(desert){
    if(seed%5<2){
      for(let j=0;j<3;j++){
        const a=j*7-10,b=5+(seed+j*3)%7;
        g.fillStyle(shade).fillRect(a,-b,8,b);
        g.fillStyle(mid).fillRect(a,-b,5,b-2);
        g.fillStyle(light).fillRect(a,-b,6,2);
      }
    }else{
      for(let j=-2;j<=2;j++){
        const h=18-4*Math.abs(j)+seed%7;
        g.fillStyle(0x546145).fillTriangle(0,0,j*7,-h,j*4,0);
        g.fillStyle(0x899957).fillTriangle(0,-2,j*7,-h,j*3,-4);
      }
    }
  }else{
    for(let j=-1;j<=1;j++){
      const a=j*7,b=12+seed%9-6*Math.abs(j);
      g.fillStyle(0x15283a).fillTriangle(a-6,0,a+j*5,-b-4,a+6,0);
      g.fillStyle(0x137c70).fillTriangle(a-4,-2,a+j*5,-b,a+4,-2);
      g.fillStyle(glow).fillTriangle(a-3,-3,a+j*5,-b,a,-5);
    }
    for(let i=1;i<=3;i++)g.fillStyle(glow,.055).fillCircle(0,-8,i*5);
  }
}
