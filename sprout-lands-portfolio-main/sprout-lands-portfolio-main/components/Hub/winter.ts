import type Phaser from 'phaser';

// Keep the original alpha edges and tile indices, shading by source brightness.
export function winterTexture(scene: Phaser.Scene, key: string, house = false) {
  const id = `winter-${key}`;
  if (scene.textures.exists(id)) return id;
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const tex = scene.textures.createCanvas(id, src.width, src.height)!;
  const ctx = tex.context;
  ctx.drawImage(src, 0, 0);
  const pixels = ctx.getImageData(0, 0, src.width, src.height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i+3]) continue;
    const light = (d[i] + 2*d[i+1] + d[i+2]) / 4;
    const y = Math.floor(i / 4 / src.width);
    if (house && y > src.height * .54) {
      const lit = d[i] > 200 && d[i+1] > 130;
      d[i] = lit ? 255 : d[i]*.7;
      d[i+1] = lit ? 177 : d[i+1]*.56;
      d[i+2] = lit ? 62 : d[i+2]*.75 + 24;
    } else {
      const t = Math.max(0, light - 60) * (key === 'tiles-dirt' ? .73 : 1);
      d[i] = 14 + t*.65;
      d[i+1] = 28 + t*.98;
      d[i+2] = 69 + t*1.16;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  tex.refresh();
  return id;
}

export function fir(scene: Phaser.Scene, x: number, y: number, height: number, festive: boolean) {
  const g = scene.add.graphics().setPosition(x,y).setScale(height/48).setDepth(y);
  g.fillStyle(0x402540).fillRect(-2,-8,4,8);
  for (let tier=3; tier>=0; tier--) {
    const w = 6 + tier*3;
    const base = -29 + tier*8;
    for (let i=-w; i<=w; i++) {
      const edge = Math.floor(Math.abs(i)*14/w);
      const top = base-15+edge;
      g.fillStyle(0x081935).fillRect(i,top,1,17-edge);
      g.fillStyle(festive ? 0x146550 : 0x164574).fillRect(i,top,1,14-edge);
      g.fillStyle(0x73b9ed).fillRect(i,top,1,3+Math.abs(i%3));
      g.fillStyle(0xd1edff).fillRect(i,top,1,1);
    }
    if (festive) {
      for (let i=-w+3; i<=w-3; i++) {
        const h = base-2-Math.round(5*i*i/(w*w));
        g.fillStyle(0xfda345).fillRect(i,h,1,1);
        if (i%5===0) g.fillStyle(i%2 ? 0xff5447 : 0xfff6ae).fillRect(i-1,h,2,2);
      }
    }
  }
  if (festive) {
    g.fillStyle(0xffac24).fillRect(-1,-48,3,8).fillRect(-4,-45,9,2);
    g.fillStyle(0xfffbd0).fillRect(-1,-45,3,3);
  }
}

function halo(scene: Phaser.Scene) {
  if (scene.textures.exists('amber-halo')) return 'amber-halo';
  const tex = scene.textures.createCanvas('amber-halo',64,64)!;
  const glow = tex.context.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'#ff9826');
  glow.addColorStop(1,'#ff730000');
  tex.context.fillStyle = glow;
  tex.context.fillRect(0,0,64,64);
  tex.refresh();
  return 'amber-halo';
}

const SIGN_PX = 3; // one art pixel = 3 world pixels, same grid as the village tiles
const SIGN_HALF = 34; // half board width, in art pixels

/**
 * Town-name landmark drawn on the village's pixel grid. (x, y) is the centre of its base.
 * Returns the footprint to block and a `greet` that flares the lights when the player walks up.
 */
export function townSign(scene: Phaser.Scene, x: number, y: number, theme: string = 'winter') {
  const sign = scene.add.container(x, y).setDepth(y);
  const g = scene.add.graphics().setScale(SIGN_PX);
  sign.add(g);
  const palette = theme === 'dune'
    ? { edge: 0x503528, frame: 0xa77345, light: 0xd5aa6e, shade: 0x765035, face: 0x634731, bottom: 0x503928, accent: '#ffe0a0' }
    : theme === 'doom'
      ? { edge: 0x14232d, frame: 0x435963, light: 0x789397, shade: 0x2b3c46, face: 0x20343d, bottom: 0x182b33, accent: '#9de4d4' }
      : { edge: 0x192e45, frame: 0x6e5140, light: 0xa88360, shade: 0x483c36, face: 0x254958, bottom: 0x1c3948, accent: '#c6eaff' };
  const OUT = palette.edge, WOOD = palette.frame, WOOD_HI = palette.light, WOOD_LO = palette.shade;
  const SNOW = 0xf3faff, SNOW_LO = 0xa9d2f5;

  // Extend the face upward, keeping the base and fairy lights at their original height.
  const extra = 18;
  // Posts, each standing in a small drift
  for (const px of [-22, 19]) {
    g.fillStyle(OUT).fillRect(px-1,-33-extra,6,33+extra);
    g.fillStyle(WOOD).fillRect(px,-32-extra,4,32+extra);
    g.fillStyle(WOOD_HI).fillRect(px,-32-extra,1,32+extra);
    g.fillStyle(WOOD_LO).fillRect(px+3,-32-extra,1,32+extra);
    g.fillStyle(theme === 'winter' ? SNOW_LO : WOOD_LO).fillRect(px-3,-2,10,2);
    g.fillStyle(theme === 'winter' ? SNOW : WOOD_HI).fillRect(px-2,-3,8,2).fillRect(px-1,-35-extra,6,2).fillRect(px,-36-extra,4,1);
  }

  // Board: wooden frame around a deep red panel with gold pins
  g.fillStyle(OUT).fillRect(-SIGN_HALF-1,-30-extra,SIGN_HALF*2+2,22+extra);
  g.fillStyle(WOOD).fillRect(-SIGN_HALF,-29-extra,SIGN_HALF*2,20+extra);
  g.fillStyle(WOOD_HI).fillRect(-SIGN_HALF,-29-extra,SIGN_HALF*2,1).fillRect(-SIGN_HALF,-29-extra,1,20+extra);
  g.fillStyle(WOOD_LO).fillRect(-SIGN_HALF,-10,SIGN_HALF*2,1).fillRect(SIGN_HALF-1,-29-extra,1,20+extra);
  g.fillStyle(OUT).fillRect(-SIGN_HALF+2,-27-extra,SIGN_HALF*2-4,16+extra);
  g.fillStyle(palette.face).fillRect(-SIGN_HALF+3,-26-extra,SIGN_HALF*2-6,14+extra);
  g.fillStyle(palette.bottom).fillRect(-SIGN_HALF+3,-14,SIGN_HALF*2-6,2);
  g.fillStyle(0xffce52);
  for (const cx of [-SIGN_HALF+3, SIGN_HALF-4]) for (const cy of [-26-extra,-13]) g.fillRect(cx,cy,1,1);

  if (theme === 'winter') {
  // Snow settled along the top edge, with uneven drips
  g.fillStyle(SNOW_LO).fillRect(-SIGN_HALF-1,-31-extra,SIGN_HALF*2+2,2);
  g.fillStyle(SNOW).fillRect(-SIGN_HALF-1,-33-extra,SIGN_HALF*2+2,2).fillRect(-SIGN_HALF+1,-34-extra,SIGN_HALF*2-2,1);
  [-31,-25,-19,-12,-4,3,9,16,23,30].forEach((dx, i) => {
    g.fillStyle(SNOW).fillRect(dx,-31-extra,2,1+i%3);
    g.fillStyle(SNOW_LO).fillRect(dx,-30-extra+i%3,2,1);
  });

  // Holly sprig on each top corner
  for (const side of [-1, 1]) {
    const hx = side*(SIGN_HALF-3);
    g.fillStyle(0x1f7a4d).fillRect(hx-2,-35-extra,2,2).fillRect(hx+1,-35-extra,2,2).fillRect(hx-1,-36-extra,3,1);
    g.fillStyle(0xe63946).fillRect(hx,-35-extra,1,2);
  }

  }

  // Fairy lights sagging below the board between the posts
  const bulbs: Phaser.GameObjects.Image[] = [];
  const colors = theme === 'dune' ? [0xffcf80, 0xffb85c, 0xffe5b0] : theme === 'doom' ? [0x72d4c4, 0xa4e8db, 0x6da6bd] : [0xffd996, 0xc1eaff, 0xffeac2];
  for (let i = -17, n = 0; i <= 17; i++) {
    const sag = Math.round(3*(1-(i/17)**2));
    g.fillStyle(OUT).fillRect(i,-8+sag,1,1);
    if ((i+17)%5 !== 2) continue;
    g.fillStyle(colors[n%3]).fillRect(i,-7+sag,2,2);
    const glow = scene.add.image(x+(i+1)*SIGN_PX, y+(-6+sag)*SIGN_PX, halo(scene))
      .setDepth(y+.2).setScale(.4).setAlpha(.55).setTint(colors[n%3]).setBlendMode('ADD');
    scene.tweens.add({ targets: glow, alpha: .2, duration: 700+n*130, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    bulbs.push(glow);
    n++;
  }

  const textWidth = 2*(SIGN_HALF-8)*SIGN_PX;
  const text = (label: string, dy: number, size: number, color: string) => {
    // Match the pixel-art canvas resolution; higher text resolution renders
    // oversized glyphs in the canvas renderer used by the village portal.
    const caption = scene.add.text(0,dy,label,{
      fontFamily:'Arial, Helvetica, sans-serif', fontStyle:'bold', fontSize:`${size}px`, color,
      resolution: 1,
    }).setOrigin(.5);
    caption.setScale(Math.min(1, textWidth / caption.width));
    sign.add(caption);
  };
  text('WELCOME TO',-126,11,palette.accent);
  text("Codered'26",-106,20,'#fff7e0');
  g.fillStyle(WOOD_HI).fillRect(-SIGN_HALF+8,-30,2*(SIGN_HALF-8),1);
  const lines = ['Approved tasks earn', 'leaderboard points', 'FOR GOODIES ONLY'];
  lines.forEach((line,i)=>text(line,-78+i*17,12,i===2?palette.accent:'#fff7e0'));

  return {
    block: [x-23*SIGN_PX, y-4*SIGN_PX, 46*SIGN_PX, 4*SIGN_PX] as const,
    greet() {
      scene.tweens.add({ targets: sign, scaleY: 1.06, duration: 110, yoyo: true, ease: 'Sine.out' });
      scene.tweens.add({ targets: bulbs, scale: .75, duration: 220, yoyo: true, ease: 'Sine.out' });
    },
  };
}

export function garland(scene: Phaser.Scene, x: number, y: number, width: number) {
  halo(scene);
  const wire = scene.add.graphics().setDepth(y+.1);
  for (let i=0;i<=width;i+=2) {
    const px = x-width/2+i;
    const py = y-54+Math.round(8*Math.abs(Math.sin(2*Math.PI*i/width)));
    wire.fillStyle(0x183443).fillRect(px,py,2,3);
    if (i%16) continue;
    wire.fillStyle(i%32 ? 0xffeb92 : 0xff5136).fillRect(px,py+2,5,6);
    scene.add.image(px+2,py+5,'amber-halo').setDepth(y+.2).setScale(.55).setAlpha(.6).setBlendMode('ADD');
  }
  scene.add.image(x,y-12,'amber-halo').setDepth(y+.2).setScale(1.6).setAlpha(.48).setBlendMode('ADD');
}

export function snowfall(scene: Phaser.Scene, width: number, height: number) {
  const snow = scene.add.graphics().setDepth(95000);
  const flakes = Array.from({length: Math.ceil(width*height/3600)}, () => ({
    x: Math.random()*width, y: Math.random()*height, size: 1+Math.floor(Math.random()*3)
  }));
  const draw = (time: number) => {
    snow.clear();
    for (const f of flakes) {
      const x = f.x + 11*Math.sin(time*.001+f.y);
      const y = (f.y+time*.013*f.size)%height;
      snow.fillStyle(0xeafaff,.28+.2*f.size).fillRect(Math.round(x),Math.round(y),f.size,f.size);
    }
  };
  scene.events.on('update',draw);
  scene.events.once('shutdown',()=>scene.events.off('update',draw));
}
