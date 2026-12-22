import {desertTerrain} from './desertTerrain';
import {citadelTerrain} from './citadelTerrain';
import {alternate,theme,palette,playerSheet,villageDecor,landmark,fortress,atmosphere,scatter} from './villageThemes';
import Phaser from 'phaser';
import { winterTexture, fir, garland, snowfall, townSign } from './winter';
import { VILLAGE_ASSETS } from './villageAssets';
import { WORLD } from './world/worldData';
import { playAnimalSound } from '../UI/music';

// Dünya scripts/village/build_village.py ile üretilir (karo katmanları, nesneler, çarpışma, kapılar).
// Bu sahne o veriyi çizer ve karakteri, hayvanları, kapıları yönetir.

// Bina görsellerinde (doğal çözünürlük, piksel) kapı eşiğinin alt kenarı.
const BUILDING_DOOR_BOTTOM: Record<string, number> = { projeler: 76, sosyal: 89, galeri: 78 };
const BUILDING_SCALE = 2;
const portal = import.meta.env.MODE === 'portal';
const destinations = {
  projeler: { house: 1, label: 'MEET', signY: 40 },
  sosyal: { house: 2, label: 'GAMES', signY: 57 },
  galeri: { house: 3, label: 'FEEDBACK', signY: 36 },
};
const buildings = WORLD.buildings.map(b => {
  const destination = destinations[b.key];
  return { ...b, ...destination, target: portal ? String(destination.house) : b.target };
});
const returnKey = portal ? 'codered-village-door' : 'lastView';
const S = WORLD.scale;
const WORLD_W = WORLD.width * WORLD.tile;
const WORLD_H = WORLD.height * WORLD.tile;

// Kapıya bu kadar yaklaşınca ipucu balonu çıkar; giriş için kapının dibindeki küçük alana yukarı yürümek gerekir.
const DOOR_HINT_DISTANCE = 90;

type Animal = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody & {
  nextAction: number;
  area: { x: number; y: number; w: number; h: number };
  kind: 'chicken' | 'cow';
  nextEmote: number;
};

interface Door {
  target: string;
  x: number;
  y: number;
  zone: Phaser.Geom.Rectangle;
  hint: Phaser.GameObjects.Image;
  hintShown: boolean;
}

export class GameScene extends Phaser.Scene {
  public physics!: Phaser.Physics.Arcade.ArcadePhysics;
  public add!: Phaser.GameObjects.GameObjectFactory;
  public input!: Phaser.Input.InputPlugin;
  public cameras!: Phaser.Cameras.Scene2D.CameraManager;
  public anims!: Phaser.Animations.AnimationManager;

  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private animals!: Phaser.Physics.Arcade.Group;
  private nextAnimalSound = 0;
  private gates: { sprite: Phaser.GameObjects.Image; cx: number; cy: number; open: boolean }[] = [];
  private doors: Door[] = [];
  private chest!: Phaser.GameObjects.Sprite;
  private chestOpen = false;
  private worldPortal?: { x: number; y: number };
  private entering = false;
  private debugOn = false;
  private doorDebug?: Phaser.GameObjects.Graphics;

  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private onPortalEnter: (target: string) => void;
  private joystickValues = { x: 0, y: 0 };

  constructor(onPortalEnter: (target: string) => void) {
    super('HubScene');
    this.onPortalEnter = onPortalEnter;
  }

  public updateJoystick(x: number, y: number) {
    this.joystickValues = { x, y };
  }

  preload() {
    this.load.setBaseURL('');
    const A = VILLAGE_ASSETS;
    for (const [key, sheet] of Object.entries(A.spritesheets)) {
      this.load.spritesheet(key, alternate && key==='player' ? playerSheet() : sheet.url, { frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight });
    }
    for (const [key, url] of Object.entries(A.images)) this.load.image(key, url);
    this.load.atlas(A.atlas.key, A.atlas.image, A.atlas.data);
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor(alternate ? palette.dark : '#081532');
    this.obstacles = this.physics.add.staticGroup();

    this.createAnimations();
    this.buildGround();
    this.buildObjects();
    this.buildBuildings();
    this.buildColliders();
    this.buildChest();
    this.buildGates();
    // Up and to the left of the spawn point: in view on arrival, clear of the chest and the plaza.
    this.buildTownSign(WORLD.spawn.x - 60, WORLD.spawn.y - 54);
    if (portal) this.buildWorldPortal(WORLD.spawn.x - 270, WORLD.spawn.y + 70);

    // Başlangıç: bir binadan dönüldüyse o binanın kapısının önü, yoksa meydan.
    const lastView = sessionStorage.getItem(returnKey);
    let spawn: { x: number; y: number } = WORLD.spawn;
    const door = this.doors.find((b) => b.target === lastView);
    if (door) spawn = { x: door.x, y: door.y + 70 };
    sessionStorage.removeItem(returnKey);

    this.player = this.physics.add.sprite(spawn.x, spawn.y, 'player');
    this.player.setScale(alternate ? 1.8 : 2.5);
    this.player.setCollideWorldBounds(true);
    // Çarpışma yalnız ayaklarda: karakter ağaç taçlarının ve çatıların arkasına geçebilir.
    this.player.setBodySize(12, 8);
    this.player.setOffset(18, 26);
    this.physics.add.collider(this.player, this.obstacles);
    if (door) this.player.play('idle-up');

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.wasd = this.input.keyboard!.addKeys('W,A,S,D') as any;

    this.animals = this.physics.add.group();
    if(alternate)atmosphere(this,WORLD_W,WORLD_H);
    else snowfall(this, WORLD_W, WORLD_H);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, true, 0.12, 0.12);
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);
    this.game.events.emit('village-ready');

    // Hata ayıklama: adres ?debug içerirse ya da F2'ye basılınca çarpışma kutuları kırmızı, kapı alanları yeşil çizilir.
    if (new URLSearchParams(window.location.search).has('debug')) this.setDebug(true);
    this.input.keyboard!.on('keydown-F2', () => this.setDebug(!this.debugOn));
  }

  // Town sign: solid along its whole base (no walking through the board) and greets the player up close.
  private buildTownSign(x: number, y: number) {
    const sign = townSign(this, x, y, theme);
    this.addBlock(...sign.block);
    let near = false;
    this.events.on('update', () => {
      if (!this.player?.body) return;
      const now = Phaser.Math.Distance.Between(this.player.x, this.player.body.bottom, x, y) < 90;
      if (now === near) return;
      near = now;
      if (!near) return;
      sign.greet();
      this.emote(x, y - 174, 'emoji_star');
    });
  }

  private setDebug(on: boolean) {
    this.debugOn = on;
    const world = this.physics.world;
    if (on && !world.debugGraphic) world.createDebugGraphic();
    world.drawDebug = on;
    world.debugGraphic?.setVisible(on).setDepth(200000).clear();
    if (!this.doorDebug) {
      this.doorDebug = this.add.graphics().setDepth(200001);
      this.doorDebug.lineStyle(2, 0x00ff00, 1);
      for (const d of this.doors) this.doorDebug.strokeRectShape(d.zone);
    }
    this.doorDebug.setVisible(on);
  }

  /** Dar ekranlarda biraz uzaklaş ki telefonda köy sıkışık görünmesin. */
  private applyZoom() {
    const w = this.scale.width;
    const zoom = w < 500 ? 1.2 : w < 900 ? 1.5 : 2;
    // Use Winter Village's framing for every theme, including after resize.
    const plazaZoom = Math.min(w / 364, this.scale.height / 490);
    const villageZoom = Math.min(zoom, Math.max(.7, plazaZoom));
    this.cameras.main.setZoom(villageZoom);
  }

  // ---------------------------------------------------------------- dünya
  private buildGround() {
    if(alternate){
      if(theme==='doom')citadelTerrain(this);
      else desertTerrain(this);
      return;
    }
    // Su: tüm dünyayı kaplayan, 4 kareli animasyonlu karo deseni
    const water = this.add.tileSprite(0, 0, WORLD_W / S, WORLD_H / S, 'water', 0).setOrigin(0).setScale(S).setDepth(-20);
    water.setTint(0x183478);
    let frame = 0;
    this.time.addEvent({ delay: 280, loop: true, callback: () => water.setFrame((frame = (frame + 1) % 4)) });

    const map = this.make.tilemap({ tileWidth: 16, tileHeight: 16, width: WORLD.width, height: WORLD.height });
    const layers: [string, string, readonly number[], number][] = [
      ['grass', 'tiles-grass', WORLD.grass, -12],
      ['dirt', 'tiles-dirt', WORLD.dirt, -11],
      ['hills', 'tiles-hills', WORLD.hills, -10],
    ];
    for (const [name, key, data, depth] of layers) {
      const ts = map.addTilesetImage(name, winterTexture(this,key), 16, 16, 0, 0)!;
      const layer = map.createBlankLayer(name, ts)!.setScale(S).setDepth(depth);
      for (let i = 0; i < data.length; i++) {
        if (data[i] >= 0) layer.putTileAt(data[i], i % WORLD.width, Math.floor(i / WORLD.width));
      }
    }
  }

  private buildObjects() {
    let trees = 0;
    for (const o of WORLD.objects) {
      if(alternate&&(o.f==='bridge_h'||o.f.startsWith('lily')||o.f.includes('rock_water')))continue;
      if (portal && o.f === 'chicken_house') {
        const y = o.y - this.textures.getFrame('village', o.f).height * S;
        this.taskSign(o.x, y - (alternate ? 22 : 12), '4 BUG HUNT', o.y + (alternate ? 1 : 0));
        this.addDoor('4', o.x, o.y, y - 40);
        if(alternate){
          fortress(this,o.x,o.y,this.textures.getFrame('village',o.f).width*S,o.y-y,4);
          continue;
        }
      }
      if (o.f.startsWith('tree')) {
        if(alternate)landmark(this,o.x,o.y,this.textures.getFrame('village',o.f).height*S,trees++);
        else fir(this,o.x,o.y,this.textures.getFrame('village',o.f).height*S,trees++%3===0);
        continue;
      }
      if(alternate&&villageDecor(this,o.x,o.y))continue;
      if(alternate&&/^(flower|sprout|mush|bush|sunflower|tomato|wheat)/.test(o.f)){
        if(theme==='doom' && /^(flower|sprout|mush|bush|sunflower)/.test(o.f))continue;
        scatter(this,o.x,o.y,!!o.flat,o.f);
        continue;
      }
      const sprite = this.add.image(o.x, o.y, 'village', o.f).setOrigin(0.5, 1).setScale(S);
      sprite.setTint(alternate ? (theme==='dune' ? 0xffb470 : 0x77a4ad) : 0x91adf6);
      // Zemin seviyesindeki nesneler (nilüfer, köprü, ekin) hep karakterin altında; diğerleri tabanına göre sıralanır.
      sprite.setDepth(o.flat ? -5 : o.y);
    }
  }

  private buildBuildings() {
    for (const b of buildings) {
      const img = this.add.image(b.doorX, b.doorY, alternate ? b.key : winterTexture(this,b.key,true)).setScale(BUILDING_SCALE);
      if(alternate){
        img.setVisible(false);
        fortress(this,b.doorX,b.doorY,img.displayWidth,BUILDING_DOOR_BOTTOM[b.key]*BUILDING_SCALE,b.house);
      }else garland(this,b.doorX,b.doorY,img.displayWidth*.82);
      img.setOrigin(0.5, BUILDING_DOOR_BOTTOM[b.key] / img.height);
      img.setDepth(b.doorY);
      if (portal) {
        // The source sprites include lettering. Draw a new nameplate in the same depth layer.
        const y = b.doorY + (b.signY - BUILDING_DOOR_BOTTOM[b.key]) * BUILDING_SCALE;
        this.taskSign(b.doorX, y, b.house + ' ' + b.label, b.doorY);
      }

      // Duvarlar: görselin alt kısmı engel; çatı bölgesinde karakter binanın arkasından geçebilir.
      const bw = img.displayWidth * 0.9;
      const bh = img.displayHeight * 0.4;
      this.addBlock(b.doorX - bw / 2, b.doorY - 2 - bh, bw, bh);

      this.addDoor(b.target, b.doorX, b.doorY, b.doorY - BUILDING_DOOR_BOTTOM[b.key] * BUILDING_SCALE - 14);
    }
  }

  private taskSign(x: number, y: number, label: string, depth: number) {
    this.add.rectangle(x, y, 106, 22, alternate ? palette.dark : 0x452b39).setStrokeStyle(2, alternate ? palette.glow : 0xe7ac61).setDepth(depth);
    const title = this.add.text(x, y + 1, label, { fontFamily: 'Arial, Helvetica, sans-serif', fontStyle: 'bold', fontSize: '13px', resolution: 1, color: '#fff1bb' })
      .setOrigin(0.5).setDepth(depth);
    title.setScale(Math.min(1, 94 / title.width));
  }

  private addDoor(target: string, x: number, y: number, hintY: number) {
    const zone = new Phaser.Geom.Rectangle(x - 20, y - 4, 40, 22);
    const hint = this.add.image(x, hintY, 'village', 'emoji_excl')
      .setScale(1.5).setDepth(100000).setAlpha(0);
    this.tweens.add({ targets: hint, y: hint.y - 6, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.doors.push({ target, x, y, zone, hint, hintShown: false });
  }

  private buildColliders() {
    for (const [x, y, w, h] of WORLD.blocked) this.addBlock(x, y, w, h);
  }

  private addBlock(x: number, y: number, w: number, h: number) {
    const r = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0xff0000, 0);
    this.physics.add.existing(r, true);
    this.obstacles.add(r);
  }

  private buildChest() {
    const { x, y } = WORLD.chest;
    this.chest = this.add.sprite(x, y, 'village', 'chest_0').setOrigin(0.5, 1).setScale(S).setDepth(y);
  }

  // Ağıl kapıları: karakter yaklaşınca menteşesinden açılır, uzaklaşınca kapanır.
  private buildGates() {
    for (const g of WORLD.gates) {
      const sprite = this.add.image(g.x, g.y, 'village', 'gate').setOrigin(0, 1).setScale(S).setDepth(g.y);
      this.gates.push({ sprite, cx: g.x + sprite.displayWidth / 2, cy: g.y - WORLD.tile * 0.4, open: false });
    }
  }

  private updateGates() {
    for (const g of this.gates) {
      const near = Phaser.Math.Distance.Between(this.player.x, this.player.body.bottom, g.cx, g.cy) < 95;
      if (near === g.open) continue;
      g.open = near;
      this.tweens.killTweensOf(g.sprite);
      this.tweens.add({ targets: g.sprite, scaleX: near ? S * 0.2 : S, duration: near ? 220 : 320, ease: near ? 'Sine.out' : 'Back.out' });
    }
  }

  private spawnAnimals() {
    this.animals = this.physics.add.group();
    const add = (kind: 'chicken' | 'cow', area: { x: number; y: number; w: number; h: number }, count: number) => {
      for (let i = 0; i < count; i++) {
        const x = area.x + 20 + Math.random() * (area.w - 40);
        const y = area.y + 20 + Math.random() * (area.h - 40);
        const a = this.animals.create(x, y, kind) as Animal;
        a.kind = kind;
        a.area = area;
        a.nextAction = 0;
        a.nextEmote = 0;
        a.setScale(alternate ? 1.8 : 2.5);
        if (kind === 'chicken') {
          a.setBodySize(10, 6).setOffset(3, 9);
        } else {
          a.setBodySize(20, 8).setOffset(6, 20);
        }
        a.play(`${kind}-idle`);
      }
    };
    add('chicken', WORLD.chickens, 3);
    add('cow', WORLD.cows, 2);
    this.physics.add.collider(this.animals, this.obstacles);
    this.physics.add.collider(this.animals, this.player);
    this.physics.add.collider(this.animals, this.animals);
  }

  /** Kelebekler, bulut gölgeleri ve su pırıltıları: dünyanın kıpırdadığını hissettiren küçük şeyler. */
  private buildAmbient() {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    // Kelebekler: çiçeklerin çevresinde dolaşır, kanat çırpar
    const colors = ['pink', 'yellow', 'blue'];
    const homes = Phaser.Utils.Array.Shuffle([...WORLD.flowers]).slice(0, 6);
    homes.forEach(([hx, hy], i) => {
      const color = colors[i % colors.length];
      const b = this.add.image(hx, hy - 30, 'village', `bfly_${color}_0`).setScale(S).setDepth(60000);
      let open = 0;
      this.time.addEvent({ delay: 140 + i * 13, loop: true, callback: () => b.setFrame(`bfly_${color}_${(open ^= 1)}`) });
      const wander = () => {
        const tx = hx + Phaser.Math.Between(-70, 70);
        const ty = hy - Phaser.Math.Between(18, 60);
        this.tweens.add({ targets: b, x: tx, y: ty, duration: Phaser.Math.Between(1400, 2600), ease: 'Sine.inOut', onComplete: wander });
      };
      if (!reduceMotion) wander();
    });

    // Bulut gölgeleri: çok soluk, yavaşça doğuya kayar
    if (!reduceMotion) {
      const g = this.add.graphics();
      g.fillStyle(0x263c30, 1);
      g.fillEllipse(120, 60, 220, 90);
      g.fillEllipse(210, 70, 160, 80);
      g.fillEllipse(60, 80, 130, 60);
      g.generateTexture('cloud-shadow', 300, 140);
      g.destroy();
      for (let i = 0; i < 4; i++) {
        const c = this.add
          .image(Phaser.Math.Between(-300, WORLD_W), Phaser.Math.Between(0, WORLD_H), 'cloud-shadow')
          .setAlpha(0.045)
          .setScale(Phaser.Math.FloatBetween(1.2, 2))
          .setDepth(90000);
        const drift = () => {
          const d = (WORLD_W + 600 - c.x) / 0.018;
          this.tweens.add({
            targets: c,
            x: WORLD_W + 300,
            duration: d,
            onComplete: () => {
              c.setPosition(-400, Phaser.Math.Between(0, WORLD_H));
              drift();
            },
          });
        };
        drift();
      }
    }

    // Su pırıltıları: kıyıya yakın sularda ara ara beliren iki piksellik parıltı
    const water = WORLD.water;
    this.time.addEvent({
      delay: 220,
      loop: true,
      callback: () => {
        const [wx, wy] = water[Math.floor(Math.random() * water.length)];
        const px = wx * WORLD.tile + Phaser.Math.Between(6, WORLD.tile - 10);
        const py = wy * WORLD.tile + Phaser.Math.Between(6, WORLD.tile - 8);
        const sp = this.add.rectangle(px, py, S * 2, S, 0xf3f4e7, 1).setDepth(-15).setAlpha(0);
        this.tweens.add({ targets: sp, alpha: 0.9, duration: 350, yoyo: true, hold: 200, onComplete: () => sp.destroy() });
      },
    });
  }

  private createAnimations() {
    const a = this.anims;
    const n = (key: string, start: number, end: number) => a.generateFrameNumbers(key, { start, end });
    a.create({ key: 'idle-down', frames: n('player', 0, 1), frameRate: 4, repeat: -1 });
    a.create({ key: 'idle-up', frames: n('player', 4, 5), frameRate: 4, repeat: -1 });
    a.create({ key: 'idle-left', frames: n('player', 8, 9), frameRate: 4, repeat: -1 });
    a.create({ key: 'idle-right', frames: n('player', 12, 13), frameRate: 4, repeat: -1 });
    a.create({ key: 'walk-down', frames: n('player', 2, 3), frameRate: 8, repeat: -1 });
    a.create({ key: 'walk-up', frames: n('player', 6, 7), frameRate: 8, repeat: -1 });
    a.create({ key: 'walk-left', frames: n('player', 10, 11), frameRate: 8, repeat: -1 });
    a.create({ key: 'walk-right', frames: n('player', 14, 15), frameRate: 8, repeat: -1 });
    a.create({ key: 'chicken-idle', frames: n('chicken', 0, 1), frameRate: 3, repeat: -1 });
    a.create({ key: 'chicken-walk', frames: n('chicken', 4, 7), frameRate: 8, repeat: -1 });
    a.create({ key: 'cow-idle', frames: n('cow', 0, 2), frameRate: 2, repeat: -1 });
    a.create({ key: 'cow-walk', frames: n('cow', 3, 4), frameRate: 4, repeat: -1 });
  }

  // ---------------------------------------------------------------- canlılar
  private emote(x: number, y: number, frame: string) {
    const e = this.add.image(x, y, 'village', frame).setScale(1.2).setDepth(100000).setAlpha(0);
    this.tweens.add({ targets: e, alpha: 1, y: y - 10, duration: 250, ease: 'Sine.out' });
    this.tweens.add({ targets: e, alpha: 0, y: y - 30, delay: 1100, duration: 400, onComplete: () => e.destroy() });
  }

  private updateAnimals(now: number) {
    this.animals.children.iterate((child) => {
      const a = child as Animal;
      if (!a?.body) return true;
      const r = a.area;

      // Alanın dışına kaçtıysa içeri yönel
      const outside = a.x < r.x + 10 || a.x > r.x + r.w - 10 || a.y < r.y + 10 || a.y > r.y + r.h - 6;
      if (outside) {
        const ang = Phaser.Math.Angle.Between(a.x, a.y, r.x + r.w / 2, r.y + r.h / 2);
        const sp = a.kind === 'cow' ? 18 : 30;
        a.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
        a.play(`${a.kind}-walk`, true);
        a.nextAction = now + 600;
      } else if (now > a.nextAction) {
        const walk = Math.random() > (a.kind === 'cow' ? 0.6 : 0.4);
        a.nextAction = now + (a.kind === 'cow' ? 2500 + Math.random() * 3000 : 1000 + Math.random() * 2000);
        if (walk) {
          const ang = Math.random() * Math.PI * 2;
          const sp = a.kind === 'cow' ? 16 : 30;
          a.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
          a.play(`${a.kind}-walk`, true);
        } else {
          a.setVelocity(0, 0);
          a.play(`${a.kind}-idle`, true);
        }
      }
      if (Math.abs(a.body.velocity.x) > 1) a.setFlipX(a.body.velocity.x < 0);
      a.setDepth(a.body.bottom);

      // Karakter yaklaşınca küçük bir tepki
      if (now > a.nextEmote && Phaser.Math.Distance.Between(a.x, a.y, this.player.x, this.player.y) < 100) {
        a.nextEmote = now + 5000;
        this.emote(a.x, a.y - (a.kind === 'cow' ? 50 : 30), a.kind === 'cow' ? 'emoji_heart' : 'emoji_note');
        // Aynı anda iki hayvan birden bağırmasın
        if (now > this.nextAnimalSound) {
          this.nextAnimalSound = now + 2500;
          playAnimalSound(a.kind, a.kind === 'cow' ? 0.5 : 0.7);
        }
      }
      return true;
    });
  }

  private buildWorldPortal(x: number, y: number) {
    const feetY = y + 30;
    const left = x - 40;
    const top = feetY - 90;
    this.worldPortal = { x, y: feetY };
    const frame = this.add.graphics().setDepth(feetY - 1);
    frame.fillStyle(0x17121e, .25).fillEllipse(x + 3, feetY + 8, 92, 19);
    const stone = theme === 'dune'
      ? { face: 0x987044, alternate: 0x87603b, edge: 0xc8a572, groove: 0x493321, accent: 0xe8bc74 }
      : theme === 'doom'
        ? { face: 0x303132, alternate: 0x252629, edge: 0x55545a, groove: 0x100e15, accent: 0xcd5743 }
        : { face: 0x52687c, alternate: 0x43596f, edge: 0xa8cddd, groove: 0x26394f, accent: 0xe2f5ff };
    // One lintel row, three open rows, and one threshold row.
    frame.fillStyle(0x171619).fillRect(left, top, 80, 100);
    frame.fillStyle(0x27272a).fillPoints([
      { x: left, y: top }, { x: left + 5, y: top - 5 },
      { x: left + 85, y: top - 5 }, { x: left + 80, y: top }
    ], true);
    frame.fillStyle(0x101012).fillPoints([
      { x: left + 80, y: top }, { x: left + 85, y: top - 5 },
      { x: left + 85, y: top + 95 }, { x: left + 80, y: top + 100 }
    ], true);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        if (row >= 1 && row < 4 && col > 0 && col < 3) continue;
        const bx = left + col * 20, by = top + row * 20;
        frame.fillStyle((row + col) % 2 ? stone.alternate : stone.face).fillRect(bx + 1, by + 1, 18, 18);
        frame.fillStyle(stone.edge).fillRect(bx + 1, by + 1, 18, 1);
        frame.fillStyle(stone.edge).fillRect(bx + 1, by + 2, 1, 16);
        frame.fillStyle(0x101112).fillRect(bx + 2, by + 18, 17, 1);
        // Angular recessed channels reproduce the reference's maze-like stone faces.
        const patterns = [
          [[3, 8], [3, 4], [10, 4], [10, 3]],
          [[8, 16], [8, 11], [15, 11], [15, 6]],
          [[3, 12], [5, 12], [5, 16]],
          [[12, 17], [16, 17], [16, 14]]
        ];
        for (const points of patterns) {
          const flip = (row + col) % 2 === 1;
          const path = points.map(([px, py]) => ({ x: bx + (flip ? 19 - px : px), y: by + py }));
          frame.lineStyle(3, stone.groove).strokePoints(path, false);
          frame.lineStyle(1, stone.edge, .65).strokePoints(path.map(p => ({ x: p.x + 1, y: p.y + 1 })), false);
          frame.lineStyle(1, 0x0c0d0e).strokePoints(path, false);
        }
      }
    }
    for (const side of [-1, 1]) {
      const sx = x + side * 30;
      if (theme === 'dune') {
        frame.lineStyle(1, stone.accent, .85);
        for (let j = 0; j < 3; j++) {
          const sy = top + 30 + j * 20;
          frame.strokePoints([{ x: sx, y: sy - 5 }, { x: sx + 4, y: sy }, { x: sx, y: sy + 5 }, { x: sx - 4, y: sy }], true);
        }
      } else if (theme === 'doom') {
        frame.lineStyle(1, stone.accent, .9).strokePoints([
          { x: sx - 3, y: top + 20 }, { x: sx + 2, y: top + 36 },
          { x: sx - 2, y: top + 42 }, { x: sx + 3, y: top + 62 }, { x: sx, y: top + 78 }
        ], false);
      } else {
        frame.fillStyle(stone.accent).fillRect(sx - 9, top + 1, 18, 3);
        frame.fillTriangle(sx - 7, top + 3, sx - 3, top + 3, sx - 5, top + 10);
        frame.fillStyle(stone.accent, .7).fillRect(sx - 8, top + 40, 6, 2);
      }
    }
    if (!alternate) frame.fillStyle(stone.accent).fillRect(left + 1, top, 78, 3);
    const energy = this.add.graphics().setDepth(feetY - .8);
    const openingTop = top + 20;
    energy.fillStyle(0x3a0754).fillRect(x - 20, openingTop, 40, 60);
    for (let inset = 0; inset < 8; inset++) {
      energy.fillStyle(0x8d20c4, .09).fillRect(x - 19 + inset, openingTop + inset, 38 - inset * 2, 58 - inset * 2);
    }
    const centerY = openingTop + 30;
    const spiral = this.add.graphics().setDepth(feetY - .7);
    const drawSpiral = (phase: number) => {
      spiral.clear();
      for (let band = 0; band < 3; band++) {
        const points: { x: number; y: number }[] = [];
        for (let i = 0; i <= 220; i++) {
          const angle = i * .12 + band * .2 + phase;
          const radius = 1 + i / 220 * 17;
          points.push({ x: x + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius * 1.55 });
        }
        spiral.lineStyle(band === 0 ? 2 : 1, band === 0 ? 0xb246d9 : 0xd26aef, band === 0 ? .45 : .3);
        spiral.strokePoints(points, false);
      }
    };
    drawSpiral(0);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.tweens.addCounter({ from: 0, to: Math.PI * 2, duration: 6000, repeat: -1,
        onUpdate: tween => drawSpiral(tween.getValue() ?? 0) });
    }
    const sparks = this.add.graphics().setDepth(feetY - .6);
    for (const [dx, dy, size] of [[-10, -16, 1.4], [12, 18, 1.8], [-13, 20, 1], [6, -26, .7], [0, 10, .7]]) {
      sparks.fillStyle(0xdabcec, .3).fillCircle(x + dx, centerY + dy, size * 2);
      sparks.fillStyle(0xf4e3b1, .9).fillRect(x + dx - size, centerY + dy - .5, size * 2, 1);
      sparks.fillRect(x + dx - .5, centerY + dy - size, 1, size * 2);
    }
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.tweens.add({ targets: sparks, alpha: .4, duration: 1400, yoyo: true, repeat: -1 });
    }
  }
  private updateChest() {
    const near = Phaser.Math.Distance.Between(this.player.x, this.player.body.bottom, this.chest.x, this.chest.y) < 80;
    if (near === this.chestOpen) return;
    this.chestOpen = near;
    const frames = near ? [1, 2, 3, 4] : [3, 2, 1, 0];
    frames.forEach((f, i) => this.time.delayedCall(i * 70, () => this.chest.setFrame(`chest_${f}`)));
    if (near) this.emote(this.chest.x, this.chest.y - 60, 'emoji_star');
  }

  private updateDoors(movingUp: boolean) {
    const feetX = this.player.x;
    const feetY = this.player.body.bottom;
    for (const d of this.doors) {
      const near = Phaser.Math.Distance.Between(feetX, feetY, d.x, d.y) < DOOR_HINT_DISTANCE;
      if (near !== d.hintShown) {
        d.hintShown = near;
        this.tweens.add({ targets: d.hint, alpha: near ? 1 : 0, duration: 180 });
      }
      if (!this.entering && movingUp && d.zone.contains(feetX, feetY)) {
        this.entering = true;
        sessionStorage.setItem(returnKey, d.target);
        this.player.setVelocity(0, 0);
        this.tweens.add({
          targets: this.player,
          alpha: 0,
          y: this.player.y - 16,
          duration: 380,
          ease: 'Sine.in',
          onComplete: () => this.onPortalEnter(d.target),
        });
      }
    }
  }

  // ---------------------------------------------------------------- döngü
  update() {
    const now = this.time.now;
    this.updateAnimals(now);
    if (!this.player?.active || this.entering) return;

    const speed = 200;
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.wasd.A.isDown) vx = -speed;
    else if (this.cursors.right.isDown || this.wasd.D.isDown) vx = speed;
    if (this.cursors.up.isDown || this.wasd.W.isDown) vy = -speed;
    else if (this.cursors.down.isDown || this.wasd.S.isDown) vy = speed;
    const joy = Math.abs(this.joystickValues.x) > 0.1 || Math.abs(this.joystickValues.y) > 0.1;
    if (joy) {
      vx = this.joystickValues.x * speed;
      vy = this.joystickValues.y * speed;
    } else if (vx !== 0 && vy !== 0) {
      vx *= 0.7071;
      vy *= 0.7071;
    }
    // Köprüye yaklaşırken ayakları yumuşakça köprünün ortasına yönlendir (dar şeride denk getirmek zorunda kalmasın).
    const br = WORLD.bridge;
    const feet = this.player.body.bottom;
    // Yalnız ağırlıklı olarak yatay yürürken: joystick'te yatay bileşen hiç tam sıfır olmadığından
    // aksi hâlde köprünün yakınında aşağı/yukarı gitmek engelleniyordu.
    if (Math.abs(vx) > Math.abs(vy) * 1.5 && this.player.x > br.x0 - 60 && this.player.x < br.x1 + 60) {
      const laneMid = (br.laneTop + br.laneBottom) / 2;
      const off = laneMid - (feet - 4);
      if (Math.abs(off) > 2 && Math.abs(off) < 70) vy += Phaser.Math.Clamp(off * 6, -speed, speed);
    }
    this.player.setVelocity(vx, vy);

    const absX = Math.abs(vx);
    const absY = Math.abs(vy);
    if (absX < 10 && absY < 10) {
      const cur = this.player.anims.currentAnim?.key ?? 'idle-down';
      this.player.play(cur.replace('walk', 'idle'), true);
    } else if (absY > absX * 1.6) {
      this.player.play(vy < 0 ? 'walk-up' : 'walk-down', true);
    } else {
      this.player.play(vx < 0 ? 'walk-left' : 'walk-right', true);
    }

    // Derinlik: ayakların hizası. Ağacın arkasındayken taç, önündeyken karakter üstte görünür.
    this.player.setDepth(this.player.body.bottom);

    if (this.worldPortal && Phaser.Math.Distance.Between(this.player.x, this.player.body.bottom, this.worldPortal.x, this.worldPortal.y) < 32) {
      this.entering = true;
      window.parent.postMessage({ type: 'village-next' }, location.origin);
      return;
    }
    this.updateChest();
    this.updateGates();
    this.updateDoors(vy < -40 && absY >= absX * 0.5);
  }
}
