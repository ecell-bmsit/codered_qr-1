import Phaser from 'phaser';
import { villageMap } from '../data/villageMap';
import { getAssetManifest, type Lang, ViewState } from '../data/i18n';

const DOOR_TOP_OFFSETS: Record<string, number> = {
  projeler: 76,
  sosyal: 89,
  galeri: 78,
};

const BUILDING_SCALE = 2;
const MAP_SCALE = villageMap.scale;
const WORLD_W = villageMap.width * villageMap.tile;
const WORLD_H = villageMap.height * villageMap.tile;
const HINT_RADIUS = 90;

interface GateEntry {
  sprite: Phaser.GameObjects.Image;
  cx: number;
  cy: number;
  open: boolean;
  vertical: boolean;
}

interface DoorEntry {
  target: ViewState;
  x: number;
  y: number;
  zone: Phaser.Geom.Rectangle;
  hint: Phaser.GameObjects.Image;
  hintShown: boolean;
}

interface AnimalSprite extends Phaser.Physics.Arcade.Sprite {
  kind: 'reindeer';
  area: { x: number; y: number; w: number; h: number };
  nextAction: number;
  nextEmote: number;
  waddlePhase?: number;
  shadow?: Phaser.GameObjects.Ellipse;
}

export class VillageScene extends Phaser.Scene {
  private lang: Lang;
  private onPortalEnter: (view: ViewState) => void;
  private gates: GateEntry[] = [];
  private doors: DoorEntry[] = [];
  private chestOpen = false;
  private entering = false;
  private debugOn = false;
  private joystickValues = { x: 0, y: 0 };

  private obstacles!: Phaser.Physics.Arcade.StaticGroup;
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'W' | 'A' | 'S' | 'D', Phaser.Input.Keyboard.Key>;
  private animals!: Phaser.Physics.Arcade.Group;
  private chest!: Phaser.GameObjects.Image;
  private playerShadow?: Phaser.GameObjects.Ellipse;
  private doorDebug?: Phaser.GameObjects.Graphics;
  private nightOverlay?: Phaser.GameObjects.RenderTexture;
  private lightStamp?: Phaser.GameObjects.Image;
  private warmGlows: Phaser.GameObjects.Image[] = [];
  private lightSources: Array<{ x: number; y: number; scale: number }> = [];
  private nightAlpha = 0;

  constructor(lang: Lang, onPortalEnter: (view: ViewState) => void) {
    super('HubScene');
    this.lang = lang;
    this.onPortalEnter = onPortalEnter;
  }

  updateJoystick(x: number, y: number) {
    this.joystickValues = { x, y };
  }

  preload() {
    this.load.setBaseURL('');
    const manifest = getAssetManifest(this.lang);
    for (const [key, sheet] of Object.entries(manifest.spritesheets)) {
      this.load.spritesheet(key, sheet.url, {
        frameWidth: sheet.frameWidth,
        frameHeight: sheet.frameHeight,
      });
    }
    for (const [key, url] of Object.entries(manifest.images)) {
      this.load.image(key, url);
    }
    this.load.atlas(manifest.atlas.key, manifest.atlas.image, manifest.atlas.data);

    this.load.svg('xmas-tree', '/assets/christmas/ChristmaasTree.svg', { width: 84, height: 89 });
    this.load.svg('xmas-gingerbread', '/assets/christmas/GingerBreadMan.svg', { width: 34, height: 44 });
    this.load.svg('xmas-present-green', '/assets/christmas/GreenPresent.svg', { width: 38, height: 43 });
    this.load.svg('xmas-present-red', '/assets/christmas/RedPresent.svg', { width: 38, height: 45 });
    this.load.svg('xmas-flake-green', '/assets/christmas/GreenSnowFlake.svg', { width: 28, height: 29 });
    this.load.svg('xmas-flake-red', '/assets/christmas/RedSnowFlake.svg', { width: 28, height: 29 });
    this.load.svg('xmas-snowman', '/assets/christmas/Snowman.svg', { width: 60, height: 75 });
    this.load.svg('xmas-candycane', '/assets/christmas/CandyCane.svg', { width: 32, height: 48 });
    this.load.svg('xmas-hollybush', '/assets/christmas/HollyBush.svg', { width: 48, height: 40 });
    this.load.svg('xmas-poinsettia', '/assets/christmas/Poinsettia.svg', { width: 28, height: 28 });
    this.load.svg('xmas-snowflower', '/assets/christmas/SnowFlower.svg', { width: 26, height: 26 });
    this.load.svg('xmas-gingerhouse', '/assets/christmas/GingerbreadHouse.svg', { width: 112, height: 120 });
    this.load.svg('xmas-snowdrift', '/assets/christmas/SnowDrift.svg', { width: 46, height: 23 });
    this.load.svg('xmas-icefloe', '/assets/christmas/IceFloe.svg', { width: 44, height: 26 });
    this.load.svg('xmas-wreath', '/assets/christmas/ChristmasWreath.svg', { width: 32, height: 32 });
    this.load.svg('xmas-reindeer', '/assets/christmas/Reindeer.svg', { width: 62, height: 56 });
    this.load.svg('xmas-building-projeler', '/assets/christmas/BuildingProjects.svg', { width: 180, height: 170 });
    this.load.svg('xmas-building-sosyal', '/assets/christmas/BuildingSocial.svg', { width: 180, height: 170 });
    this.load.svg('xmas-building-galeri', '/assets/christmas/BuildingGallery.svg', { width: 180, height: 170 });
    this.load.svg('xmas-bridge', '/assets/christmas/WinterBridge.svg', { width: 144, height: 64 });
    this.load.svg('xmas-crop', '/assets/christmas/PeppermintCrop.svg', { width: 38, height: 38 });
    this.load.svg('xmas-cookies', '/assets/christmas/CookiePlate.svg', { width: 42, height: 32 });
    this.load.svg('xmas-rock', '/assets/christmas/SnowyRock.svg', { width: 42, height: 32 });
    this.load.svg('xmas-banner', '/assets/christmas/CoderedBanner.svg', { width: 200, height: 92 });
    this.load.svg('xmas-lamp', '/assets/christmas/FestiveLamp.svg', { width: 42, height: 63 });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBackgroundColor('#9bd4c3');
    this.obstacles = this.physics.add.staticGroup();

    this.createAnimations();
    this.buildGround();
    this.buildObjects();
    this.buildBuildings();
    this.buildColliders();
    this.buildChest();
    this.buildGates();

    const lastView = sessionStorage.getItem('lastView');
    let spawn = villageMap.spawn;
    const fromBuilding = villageMap.buildings.find((b) => b.target === lastView);
    if (fromBuilding) {
      spawn = { x: fromBuilding.doorX, y: fromBuilding.doorY + 70 };
    }
    sessionStorage.removeItem('lastView');

    this.player = this.physics.add.sprite(spawn.x, spawn.y, 'player', 16);
    this.player.setScale(1.0);
    this.player.setCollideWorldBounds(true);
    this.player.setBodySize(24, 14);
    this.player.setOffset(20, 46);
    this.physics.add.collider(this.player, this.obstacles);

    this.player.play(fromBuilding ? 'idle-up' : 'idle-down');
    this.playerShadow = this.addShadow(this.player.x, this.player.y + 28, 30, 10, 0.24);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = this.input.keyboard.addKeys('W,A,S,D') as Record<
        'W' | 'A' | 'S' | 'D',
        Phaser.Input.Keyboard.Key
      >;
      this.input.keyboard.on('keydown-F2', () => this.setDebug(!this.debugOn));
    }

    this.animals = this.physics.add.group();
    this.buildAmbient();
    this.buildLighting();

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, true, 0.12, 0.12);
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);

    if (new URLSearchParams(window.location.search).has('debug')) {
      this.setDebug(true);
    }
  }

  private setDebug(enabled: boolean) {
    this.debugOn = enabled;
    const world = this.physics.world;
    if (enabled && !world.debugGraphic) {
      world.createDebugGraphic();
    }
    world.drawDebug = enabled;
    world.debugGraphic?.setVisible(enabled).setDepth(200000).clear();
    if (!this.doorDebug) {
      this.doorDebug = this.add.graphics().setDepth(200001);
      this.doorDebug.lineStyle(2, 0x00ff00, 1);
      for (const d of this.doors) {
        this.doorDebug.strokeRectShape(d.zone);
      }
    }
    this.doorDebug.setVisible(enabled);
  }

  private applyZoom() {
    const w = this.scale.width;
    // The reference viewport spans 16 tiles, each 120 screen pixels at 1920px.
    const tilePixels = Phaser.Math.Clamp(Math.round(w / 16), 48, 144);
    this.cameras.main.setZoom(tilePixels / villageMap.tile);
  }

  // Replace the shared turf palette without changing tile edges or path geometry.
  private snowTiles(key: string) {
    const winter = `${key}-winter`;
    if (this.textures.exists(winter)) return winter;
    const source = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const texture = this.textures.createCanvas(winter, source.width, source.height);
    if (!texture) return key;
    const ctx = texture.getContext();
    ctx.drawImage(source, 0, 0);
    const pixels = ctx.getImageData(0, 0, source.width, source.height);
    const palette: Record<number, number[]> = {
      0xc0d470: [213, 233, 249], 0xa4c263: [177, 211, 237],
      0x78a158: [109, 154, 201], 0x8db15d: [143, 184, 219],
      0xd2e077: [236, 249, 255], 0xe8eeaa: [255, 255, 255],
      0xeae178: [247, 253, 255],
    };
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const color = palette[(data[i] << 16) | (data[i + 1] << 8) | data[i + 2]];
      if (color) data.set(color, i);
    }
    ctx.putImageData(pixels, 0, 0);
    texture.refresh();
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return winter;
  }

  private buildGround() {
    const waterBg = this.add
      .tileSprite(0, 0, WORLD_W / MAP_SCALE, WORLD_H / MAP_SCALE, 'water', 0)
      .setOrigin(0)
      .setScale(MAP_SCALE)
      .setTint(0xa9eaff)
      .setDepth(-20);

    let frame = 0;
    this.time.addEvent({
      delay: 280,
      loop: true,
      callback: () => waterBg.setFrame((frame = (frame + 1) % 4)),
    });

    const map = this.make.tilemap({
      tileWidth: 16,
      tileHeight: 16,
      width: villageMap.width,
      height: villageMap.height,
    });

    const layers: Array<[string, string, number[], number]> = [
      ['grass', 'tiles-grass', villageMap.grass, -12],
      ['dirt', 'tiles-dirt', villageMap.dirt, -11],
      ['hills', 'tiles-hills', villageMap.hills, -10],
    ];

    for (const [name, tilesetKey, data, depth] of layers) {
      const tileset = map.addTilesetImage(name, this.snowTiles(tilesetKey), 16, 16, 0, 0);
      if (!tileset) continue;
      const layer = map.createBlankLayer(name, tileset);
      if (!layer) continue;
      layer.setScale(MAP_SCALE).setDepth(depth);
      for (let i = 0; i < data.length; i++) {
        if (data[i] >= 0) {
          layer.putTileAt(data[i], i % villageMap.width, Math.floor(i / villageMap.width));
        }
      }
    }
  }

  private drawPlaza() {
    // Stepped, pixel-rounded shoulders around the east bridge approach.
    const paths = this.add.graphics().setDepth(-9);
    paths.fillStyle(0xe8cfa6);
    const lane = (x: number, y: number, width: number, height: number) => {
      paths.fillRect(x + 9, y, width - 18, height);
      paths.fillRect(x + 3, y + 3, width - 6, height - 6);
      paths.fillRect(x, y + 9, width, height - 18);
    };
    lane(504, 432, 540, 96);
    lane(648, 384, 288, 192);
    lane(696, 336, 192, 288);
  }

  private addShadow(x: number, y: number, w: number, h: number, alpha = 0.22) {
    return this.add.ellipse(x, y, w, h, 0x0f172a, alpha).setDepth(-6);
  }

  private buildObjects() {
    this.drawPlaza();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    villageMap.objects.forEach((obj, idx) => {
      if (obj.f === 'tree' || obj.f === 'tree_fruit' || obj.f === 'tree_tall') {
        const treeScale = obj.f === 'tree_tall' ? 1.12 : obj.f === 'tree_fruit' ? 1.04 : 0.96;
        this.addShadow(obj.x, obj.y - 3, 64 * treeScale, 18 * treeScale, 0.25);
        const tree = this.add
          .image(obj.x, obj.y, 'xmas-tree')
          .setOrigin(0.5, 1)
          .setScale(treeScale)
          .setDepth(obj.y);
        if (!reduced) {
          this.tweens.add({
            targets: tree,
            angle: { from: -1.6, to: 1.6 },
            duration: 2400 + (idx % 5) * 260,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.inOut',
            delay: (idx % 7) * 180,
          });
        }
        return;
      }

      if (obj.f === 'sunflower') {
        this.addShadow(obj.x, obj.y - 2, 42, 12, 0.22);
        const snowman = this.add
          .image(obj.x, obj.y, 'xmas-snowman')
          .setOrigin(0.5, 1)
          .setScale(1.0)
          .setDepth(obj.y);
        if (!reduced) {
          this.tweens.add({
            targets: snowman,
            angle: { from: -2, to: 2 },
            duration: 2100 + (idx % 3) * 300,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.inOut',
          });
        }
        return;
      }

      if (obj.f === 'bush' || obj.f === 'bush_berry') {
        const s = obj.f === 'bush_berry' ? 1.05 : 0.95;
        this.addShadow(obj.x, obj.y - 2, 40 * s, 12 * s, 0.22);
        this.add
          .image(obj.x, obj.y, 'xmas-hollybush')
          .setOrigin(0.5, 1)
          .setScale(s)
          .setDepth(obj.y);
        return;
      }

      if (obj.f === 'chicken_house') {
        this.addShadow(obj.x, obj.y - 3, 94, 20, 0.25);
        this.add
          .image(obj.x, obj.y, 'xmas-gingerhouse')
          .setOrigin(0.5, 1)
          .setScale(1.0)
          .setDepth(obj.y);
        return;
      }

      if (obj.f === 'stump' || obj.f === 'mush_red' || obj.f === 'mush_red2' || obj.f === 'mush_purple2') {
        const s = obj.f === 'stump' ? 0.95 : 0.7;
        this.addShadow(obj.x + 2, obj.y - 2, 22 * s, 8 * s, 0.2);
        this.add
          .image(obj.x, obj.y, 'xmas-candycane')
          .setOrigin(0.5, 1)
          .setScale(s)
          .setDepth(obj.y);
        return;
      }

      if (obj.f === 'flower_pink' || obj.f === 'flower_pink_small' || obj.f === 'flower_y') {
        this.add
          .image(obj.x, obj.y, 'xmas-poinsettia')
          .setOrigin(0.5, 1)
          .setScale(obj.f === 'flower_pink_small' ? 0.72 : 0.95)
          .setDepth(obj.flat ? -5 : obj.y);
        return;
      }

      if (obj.f === 'flower_blue' || obj.f === 'flower_y_small') {
        this.add
          .image(obj.x, obj.y, 'xmas-snowflower')
          .setOrigin(0.5, 1)
          .setScale(obj.f === 'flower_y_small' ? 0.72 : 0.95)
          .setDepth(obj.flat ? -5 : obj.y);
        return;
      }

      if (obj.f === 'sprout' || obj.f === 'sprouts' || obj.f === 'hay') {
        this.add
          .image(obj.x, obj.y, 'xmas-snowdrift')
          .setOrigin(0.5, 1)
          .setScale(obj.f === 'hay' ? 0.95 : 0.75)
          .setDepth(-5);
        return;
      }

      if (obj.f === 'lily' || obj.f === 'lily_big') {
        this.add
          .image(obj.x, obj.y, 'xmas-icefloe')
          .setOrigin(0.5, 1)
          .setScale(obj.f === 'lily_big' ? 1.15 : 0.85)
          .setDepth(-5);
        return;
      }

      if (obj.f === 'milk' || obj.f === 'log') {
        const key = obj.f === 'milk' ? 'xmas-present-green' : 'xmas-present-red';
        this.addShadow(obj.x, obj.y - 2, 32, 10, 0.22);
        this.add
          .image(obj.x, obj.y, key)
          .setOrigin(0.5, 1)
          .setScale(0.9)
          .setDepth(obj.y);
        this.addBlock(obj.x - 14, obj.y - 16, 28, 16);
        return;
      }

      if (obj.f === 'bridge_h') {
        this.add
          .image(obj.x, obj.y, 'village', 'bridge_h')
          .setOrigin(0.5, 1)
          .setScale(MAP_SCALE)
          .setDepth(-5);
        return;
      }

      if (obj.f.startsWith('wheat_') || obj.f.startsWith('tomato_')) {
        this.add
          .image(obj.x, obj.y, 'xmas-crop')
          .setOrigin(0.5, 1)
          .setScale(0.85)
          .setDepth(-5);
        return;
      }

      if (obj.f === 'nest_egg') {
        this.add
          .image(obj.x, obj.y, 'xmas-cookies')
          .setOrigin(0.5, 1)
          .setScale(0.85)
          .setDepth(-5);
        return;
      }

      if (obj.f === 'rock_small' || obj.f === 'rock_water' || obj.f === 'rock_water_small') {
        const s = obj.f.includes('small') ? 0.65 : 0.9;
        if (!obj.flat) {
          this.addShadow(obj.x, obj.y - 2, 34 * s, 10 * s, 0.22);
        }
        this.add
          .image(obj.x, obj.y, 'xmas-rock')
          .setOrigin(0.5, 1)
          .setScale(s)
          .setDepth(obj.flat ? -5 : obj.y);
        return;
      }

      const atlasImg = this.add
        .image(obj.x, obj.y, 'village', obj.f)
        .setOrigin(0.5, 1)
        .setScale(MAP_SCALE)
        .setDepth(obj.flat ? -5 : obj.y);
      if (obj.f.startsWith('fence_')) {
        atlasImg.setTint(0xe2e8f0);
      }
    });
  }

  private buildBuildings() {
    for (const b of villageMap.buildings) {
      this.addShadow(b.doorX, b.doorY - 2, 154, 28, 0.24);
      const sprite = this.add.image(b.doorX, b.doorY, b.key);
      sprite.setScale(BUILDING_SCALE);
      sprite.setOrigin(0.5, DOOR_TOP_OFFSETS[b.key] / sprite.height);
      sprite.setDepth(b.doorY);

      const lights = this.add.graphics().setDepth(b.doorY + 1);
      for (let i = -7; i <= 7; i++) {
        const x = b.doorX + i * 11;
        const y = b.doorY - 68 + Math.round(5 * Math.cos(i * Math.PI / 4));
        const bulb = [0xffcc58, 0xff7566, 0xffe993, 0x72efcf][i + 7 & 3];
        lights.fillStyle(bulb, 0.24).fillCircle(x, y, 6);
        lights.fillStyle(bulb).fillRect(x - 2, y - 2, 4, 5);
        lights.fillStyle(0xfff9df).fillRect(x - 1, y - 1, 2, 2);
      }

      this.add
        .image(b.doorX, b.doorY - 46, 'xmas-wreath')
        .setScale(0.85)
        .setDepth(b.doorY + 1);
      this.add
        .image(b.doorX - 42, b.doorY + 6, 'xmas-present-red')
        .setOrigin(0.5, 1)
        .setScale(0.75)
        .setDepth(b.doorY + 6);
      this.addBlock(b.doorX - 42 - 12, b.doorY + 6 - 14, 24, 14);
      this.add
        .image(b.doorX + 42, b.doorY + 6, 'xmas-present-green')
        .setOrigin(0.5, 1)
        .setScale(0.75)
        .setDepth(b.doorY + 6);
      this.addBlock(b.doorX + 42 - 12, b.doorY + 6 - 14, 24, 14);

      // Keep the original collision footprint independent of the seasonal art.
      const blockW = 180 * 0.86;
      const blockH = 170 * 0.36;
      this.addBlock(b.doorX - blockW / 2, b.doorY - 2 - blockH, blockW, blockH);

      const zone = new Phaser.Geom.Rectangle(b.doorX - 20, b.doorY - 4, 40, 22);
      const hint = this.add
        .image(b.doorX, b.doorY - DOOR_TOP_OFFSETS[b.key] * BUILDING_SCALE - 14, 'village', 'emoji_excl')
        .setScale(1.5)
        .setDepth(100000)
        .setAlpha(0);

      this.tweens.add({
        targets: hint,
        y: hint.y - 6,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });

      this.doors.push({
        target: b.target as ViewState,
        x: b.doorX,
        y: b.doorY,
        zone,
        hint,
        hintShown: false,
      });
    }
  }

  private buildColliders() {
    for (const [x, y, w, h] of villageMap.blocked) {
      this.addBlock(x, y, w, h);
    }
  }

  private addBlock(x: number, y: number, w: number, h: number) {
    const rect = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0xff0000, 0);
    this.physics.add.existing(rect, true);
    this.obstacles.add(rect);
  }

  private buildChest() {
    const { x, y } = villageMap.chest;
    this.addShadow(x, y - 2, 38, 12, 0.24);
    this.chest = this.add
      .image(x, y, 'village', 'chest_0')
      .setOrigin(0.5, 1)
      .setScale(MAP_SCALE)
      .setDepth(y);
    this.addBlock(x - 18, y - 18, 36, 18);
  }

  private buildGates() {
    for (const g of villageMap.gates as Array<{ x: number; y: number; vertical?: boolean }>) {
      const vertical = Boolean(g.vertical);
      const sprite = this.add
        .image(g.x, g.y, 'village', 'gate')
        .setOrigin(vertical ? 0 : 0, vertical ? 0.5 : 1)
        .setScale(MAP_SCALE)
        .setTint(0xe2e8f0)
        .setDepth(vertical ? g.y + 48 : g.y);
      if (vertical) {
        sprite.setAngle(90);
      }
      this.gates.push({
        sprite,
        cx: vertical ? g.x : g.x + sprite.displayWidth / 2,
        cy: vertical ? g.y + 24 : g.y - villageMap.tile * 0.4,
        open: false,
        vertical,
      });
    }
  }

  private updateGates() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    for (const g of this.gates) {
      const near = Phaser.Math.Distance.Between(this.player.x, body.bottom, g.cx, g.cy) < 95;
      if (near !== g.open) {
        g.open = near;
        this.tweens.killTweensOf(g.sprite);
        this.tweens.add({
          targets: g.sprite,
          scaleX: near ? MAP_SCALE * 0.2 : MAP_SCALE,
          duration: near ? 220 : 320,
          ease: near ? 'Sine.out' : 'Back.out',
        });
      }
    }
  }

  private spawnAnimals() {
    this.animals = this.physics.add.group();
    const spawnGroup = (
      area: { x: number; y: number; w: number; h: number },
      count: number,
    ) => {
      for (let i = 0; i < count; i++) {
        const ax = area.x + 20 + Math.random() * (area.w - 40);
        const ay = area.y + 20 + Math.random() * (area.h - 40);
        const sprite = this.animals.create(ax, ay, 'xmas-reindeer') as AnimalSprite;
        sprite.kind = 'reindeer';
        sprite.area = area;
        sprite.nextAction = 0;
        sprite.nextEmote = 0;
        sprite.waddlePhase = Math.random() * Math.PI * 2;
        sprite.setScale(1.0);
        sprite.setBodySize(36, 16).setOffset(13, 38);
        sprite.shadow = this.addShadow(ax, ay + 25, 38, 11, 0.22);
      }
    };

    spawnGroup(villageMap.chickens, 2);
    spawnGroup(villageMap.cows, 2);

    this.physics.add.collider(this.animals, this.obstacles);
    this.physics.add.collider(this.animals, this.player);
    this.physics.add.collider(this.animals, this.animals);

    // Static decorative Gingerbread Men placed at festive spots across the village
    const staticGingerbreadSpots: Array<[number, number]> = [
      [672, 504],   // Near Codered'26 banner
      [832, 320],   // Outside CHALLENGE 3
      [1248, 344],  // Outside CHALLENGE 1
      [282, 1086],  // Outside CHALLENGE 2
      [756, 832],   // Inside Gingerbread House yard
    ];
    for (const [gx, gy] of staticGingerbreadSpots) {
      this.addShadow(gx, gy - 2, 24, 8, 0.22);
      this.add
        .image(gx, gy, 'xmas-gingerbread')
        .setOrigin(0.5, 1)
        .setDepth(gy);
      this.addBlock(gx - 11, gy - 14, 22, 14);
    }
  }

  private buildAmbient() {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const flakeKeys = ['xmas-flake-red', 'xmas-flake-green'];

    Phaser.Utils.Array.Shuffle([...villageMap.flowers])
      .slice(0, 6)
      .forEach(([fx, fy], idx) => {
        const key = flakeKeys[idx % flakeKeys.length];
        const flake = this.add
          .image(fx, fy - 30, key)
          .setScale(0.75)
          .setAlpha(0.92)
          .setDepth(60000);

        const flutter = () => {
          const nx = fx + Phaser.Math.Between(-70, 70);
          const ny = fy - Phaser.Math.Between(18, 60);
          this.tweens.add({
            targets: flake,
            x: nx,
            y: ny,
            angle: flake.angle + Phaser.Math.Between(90, 180),
            duration: Phaser.Math.Between(1800, 3000),
            ease: 'Sine.inOut',
            onComplete: flutter,
          });
        };
        if (!reduced) flutter();
      });

    if (!reduced) {
      for (let i = 0; i < 12; i++) {
        const key = flakeKeys[i % flakeKeys.length];
        const sx = Phaser.Math.Between(0, WORLD_W);
        const sy = Phaser.Math.Between(-100, WORLD_H);
        const snow = this.add
          .image(sx, sy, key)
          .setScale(Phaser.Math.FloatBetween(0.45, 0.85))
          .setAlpha(Phaser.Math.FloatBetween(0.45, 0.8))
          .setDepth(95000);

        const fall = () => {
          const dur = ((WORLD_H + 80 - snow.y) / WORLD_H) * Phaser.Math.Between(11000, 17000);
          this.tweens.add({
            targets: snow,
            y: WORLD_H + 80,
            x: snow.x + Phaser.Math.Between(-120, 120),
            angle: snow.angle + Phaser.Math.Between(180, 360),
            duration: Math.max(1500, dur),
            ease: 'Linear',
            onComplete: () => {
              snow.setPosition(Phaser.Math.Between(0, WORLD_W), -40);
              fall();
            },
          });
        };
        fall();
      }
    }

    if (!reduced) {
      const gfx = this.add.graphics();
      gfx.fillStyle(0x263b70, 1);
      gfx.fillEllipse(120, 60, 220, 90);
      gfx.fillEllipse(210, 70, 160, 80);
      gfx.fillEllipse(60, 80, 130, 60);
      gfx.generateTexture('cloud-shadow', 300, 140);
      gfx.destroy();

      for (let i = 0; i < 4; i++) {
        const cloud = this.add
          .image(Phaser.Math.Between(-300, WORLD_W), Phaser.Math.Between(0, WORLD_H), 'cloud-shadow')
          .setAlpha(0.045)
          .setScale(Phaser.Math.FloatBetween(1.2, 2))
          .setDepth(90000);

        const drift = () => {
          const dur = (WORLD_W + 600 - cloud.x) / 0.018;
          this.tweens.add({
            targets: cloud,
            x: WORLD_W + 300,
            duration: dur,
            onComplete: () => {
              cloud.setPosition(-400, Phaser.Math.Between(0, WORLD_H));
              drift();
            },
          });
        };
        drift();
      }
    }

    const waterTiles = villageMap.water;
    this.time.addEvent({
      delay: 220,
      loop: true,
      callback: () => {
        const [tx, ty] = waterTiles[Math.floor(Math.random() * waterTiles.length)];
        const sx = tx * villageMap.tile + Phaser.Math.Between(6, villageMap.tile - 10);
        const sy = ty * villageMap.tile + Phaser.Math.Between(6, villageMap.tile - 8);
        const sparkle = this.add
          .rectangle(sx, sy, MAP_SCALE * 2, MAP_SCALE, 0xf3f5f7, 1)
          .setDepth(-15)
          .setAlpha(0);
        this.tweens.add({
          targets: sparkle,
          alpha: 0.9,
          duration: 350,
          yoyo: true,
          hold: 200,
          onComplete: () => sparkle.destroy(),
        });
      },
    });
  }

  private createAnimations() {
    const anims = this.anims;
    const frames = (key: string, start: number, end: number) =>
      anims.generateFrameNumbers(key, { start, end });

    anims.create({ key: 'idle-down', frames: frames('player', 16, 17), frameRate: 4, repeat: -1 });
    anims.create({ key: 'idle-up', frames: frames('player', 22, 23), frameRate: 4, repeat: -1 });
    anims.create({ key: 'idle-left', frames: frames('player', 4, 5), frameRate: 4, repeat: -1 });
    anims.create({ key: 'idle-right', frames: frames('player', 10, 11), frameRate: 4, repeat: -1 });
    anims.create({ key: 'walk-down', frames: frames('player', 12, 15), frameRate: 8, repeat: -1 });
    anims.create({ key: 'walk-up', frames: frames('player', 18, 21), frameRate: 8, repeat: -1 });
    anims.create({ key: 'walk-left', frames: frames('player', 0, 3), frameRate: 8, repeat: -1 });
    anims.create({ key: 'walk-right', frames: frames('player', 6, 9), frameRate: 8, repeat: -1 });
    anims.create({ key: 'chicken-idle', frames: frames('chicken', 0, 1), frameRate: 3, repeat: -1 });
    anims.create({ key: 'chicken-walk', frames: frames('chicken', 4, 7), frameRate: 8, repeat: -1 });
    anims.create({ key: 'cow-idle', frames: frames('cow', 0, 2), frameRate: 2, repeat: -1 });
    anims.create({ key: 'cow-walk', frames: frames('cow', 3, 4), frameRate: 4, repeat: -1 });
  }

  private emote(x: number, y: number, frame: string) {
    const img = this.add.image(x, y, 'village', frame).setScale(1.2).setDepth(100000).setAlpha(0);
    this.tweens.add({ targets: img, alpha: 1, y: y - 10, duration: 250, ease: 'Sine.out' });
    this.tweens.add({
      targets: img,
      alpha: 0,
      y: y - 30,
      delay: 1100,
      duration: 400,
      onComplete: () => img.destroy(),
    });
  }

  private updateAnimals(now: number) {
    this.animals.children.iterate((obj) => {
      const a = obj as AnimalSprite;
      if (!a?.body) return true;
      const body = a.body as Phaser.Physics.Arcade.Body;
      const area = a.area;

      if (a.x < area.x + 10 || a.x > area.x + area.w - 10 || a.y < area.y + 10 || a.y > area.y + area.h - 6) {
        const angle = Phaser.Math.Angle.Between(a.x, a.y, area.x + area.w / 2, area.y + area.h / 2);
        const speed = 24;
        a.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        a.nextAction = now + 600;
      } else if (now > a.nextAction) {
        const shouldWalk = Math.random() > 0.55;
        a.nextAction = now + 2200 + Math.random() * 2800;
        if (shouldWalk) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 22;
          a.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
        } else {
          a.setVelocity(0, 0);
        }
      }

      if (Math.abs(body.velocity.x) > 1) {
        a.setFlipX(body.velocity.x < 0);
      }

      const moving = Math.hypot(body.velocity.x, body.velocity.y) > 4;
      if (moving) {
        const phase = now * 0.009 + (a.waddlePhase ?? 0);
        a.setAngle(Math.sin(phase) * 4);
        a.setScale(1.0, 1.0 + Math.abs(Math.sin(phase)) * 0.08);
      } else {
        a.setAngle(0);
        a.setScale(1.0, 1.0);
      }

      a.setDepth(body.bottom);
      if (a.shadow) {
        a.shadow.setPosition(a.x, body.bottom - 2);
      }

      if (
        now > a.nextEmote &&
        Phaser.Math.Distance.Between(a.x, a.y, this.player.x, this.player.y) < 100
      ) {
        a.nextEmote = now + 5000;
        this.emote(a.x, a.y - 50, 'emoji_heart');
      }
      return true;
    });
  }

  private updateChest() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const near = Phaser.Math.Distance.Between(this.player.x, body.bottom, this.chest.x, this.chest.y) < 80;
    if (near === this.chestOpen) return;
    this.chestOpen = near;
    this.chest.setFrame(near ? 'chest_4' : 'chest_0');
    if (near) {
      this.emote(this.chest.x, this.chest.y - 60, 'emoji_star');
    }
  }

  private updateDoors(walkingUp: boolean) {
    const px = this.player.x;
    const py = (this.player.body as Phaser.Physics.Arcade.Body).bottom;
    for (const d of this.doors) {
      const near = Phaser.Math.Distance.Between(px, py, d.x, d.y) < HINT_RADIUS;
      if (near !== d.hintShown) {
        d.hintShown = near;
        this.tweens.add({ targets: d.hint, alpha: near ? 1 : 0, duration: 180 });
      }
      if (!this.entering && walkingUp && d.zone.contains(px, py)) {
        this.entering = true;
        sessionStorage.setItem('lastView', d.target);
        this.player.setVelocity(0, 0);
        this.tweens.add({
          targets: this.player,
          alpha: 0,
          y: '-=16',
          duration: 380,
          ease: 'Sine.in',
          onComplete: () => this.onPortalEnter(d.target),
        });
      }
    }
  }

  update() {
    const now = this.time.now;
    this.updateAnimals(now);
    if (!this.player?.active || this.entering) return;

    const speed = 200;
    let vx = 0;
    let vy = 0;

    if (this.cursors?.left.isDown || this.wasd?.A.isDown) vx = -speed;
    else if (this.cursors?.right.isDown || this.wasd?.D.isDown) vx = speed;

    if (this.cursors?.up.isDown || this.wasd?.W.isDown) vy = -speed;
    else if (this.cursors?.down.isDown || this.wasd?.S.isDown) vy = speed;

    if (Math.abs(this.joystickValues.x) > 0.1 || Math.abs(this.joystickValues.y) > 0.1) {
      vx = this.joystickValues.x * speed;
      vy = this.joystickValues.y * speed;
    } else if (vx !== 0 && vy !== 0) {
      vx *= 0.7071;
      vy *= 0.7071;
    }

    const bridges = (villageMap as { bridges?: Array<typeof villageMap.bridge> }).bridges ?? [villageMap.bridge];
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    for (const bridge of bridges) {
      if (
        Math.abs(vx) > Math.abs(vy) * 1.5 &&
        this.player.x > bridge.x0 - 60 &&
        this.player.x < bridge.x1 + 60
      ) {
        const diff = (bridge.laneTop + bridge.laneBottom) / 2 - (body.bottom - 4);
        if (Math.abs(diff) > 2 && Math.abs(diff) < 70) {
          vy += Phaser.Math.Clamp(diff * 6, -speed, speed);
        }
      }
    }

    this.player.setVelocity(vx, vy);

    const ax = Math.abs(vx);
    const ay = Math.abs(vy);
    if (ax < 10 && ay < 10) {
      const curr = this.player.anims.currentAnim?.key ?? 'idle-down';
      this.player.play(curr.replace('walk', 'idle'), true);
    } else if (ay > ax * 1.6) {
      this.player.play(vy < 0 ? 'walk-up' : 'walk-down', true);
    } else {
      this.player.play(vx < 0 ? 'walk-left' : 'walk-right', true);
    }

    this.player.setDepth(body.bottom);
    this.playerShadow?.setPosition(this.player.x, body.bottom - 1);
    this.updateChest();
    this.updateGates();
    this.updateDoors(vy < -40 && ay >= ax * 0.5);
    this.updateLighting();
  }

  private computeNightAlpha(): number {
    const params = new URLSearchParams(window.location.search);
    const timeParam = params.get('time');
    const hourParam = params.get('hour');
    let hour: number;
    if (timeParam === 'night') hour = 22;
    else if (timeParam === 'day') hour = 12;
    else if (hourParam !== null && !Number.isNaN(Number(hourParam))) hour = Number(hourParam);
    else {
      const now = new Date();
      hour = now.getHours() + now.getMinutes() / 60;
    }

    // Daytime (06:00 - 18:00): 0 darkness (exact original daytime look)
    if (hour >= 6 && hour < 18) return 0;
    // Dusk (18:00 - 20:00): smooth 0 -> 0.62
    if (hour >= 18 && hour < 20) return ((hour - 18) / 2) * 0.62;
    // Dawn (05:00 - 06:00): smooth 0.62 -> 0
    if (hour >= 5 && hour < 6) return (1 - (hour - 5)) * 0.62;
    // Night (20:00 - 05:00): full cozy night
    return 0.62;
  }

  private buildLighting() {
    // Generate soft radial light mask & warm amber glow textures once
    if (!this.textures.exists('light-mask')) {
      const canvasTex = this.textures.createCanvas('light-mask', 256, 256);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0.65)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        canvasTex.refresh();
      }
    }

    if (!this.textures.exists('warm-glow')) {
      const glowTex = this.textures.createCanvas('warm-glow', 256, 256);
      if (glowTex) {
        const ctx = glowTex.getContext();
        const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
        grad.addColorStop(0, 'rgba(255,210,110,0.55)');
        grad.addColorStop(0.5, 'rgba(255,175,75,0.2)');
        grad.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        glowTex.refresh();
      }
    }

    this.lightSources = [];
    this.warmGlows = [];

    const addLight = (x: number, y: number, scale: number, withWarmGlow = true) => {
      this.lightSources.push({ x, y, scale });
      if (withWarmGlow) {
        const glow = this.add
          .image(x, y, 'warm-glow')
          .setScale(scale * 0.85)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(97999)
          .setVisible(false);
        this.warmGlows.push(glow);
      }
    };

    for (const b of villageMap.buildings) {
      addLight(b.doorX, b.doorY - 26, 0.78, true);
    }

    const gingerHouse = villageMap.objects.find((o) => o.f === 'chicken_house');
    if (gingerHouse) {
      addLight(gingerHouse.x, gingerHouse.y - 36, 0.55, true);
    }

    addLight(villageMap.chest.x, villageMap.chest.y - 16, 0.45, true);
    const bridges = (villageMap as { bridges?: Array<typeof villageMap.bridge> }).bridges ?? [villageMap.bridge];
    for (const br of bridges) {
      addLight((br.x0 + br.x1) / 2, br.laneTop + 18, 0.5, true);
    }

    // Keep the central crossing clear for the player.

    // Decorative festive lamp posts throughout the map
    const lampSpots: Array<[number, number]> = [
      [708, 384],  // CHALLENGE 3 path (Center Island)
      [1008, 444], // Bridge 1 West approach
      [1200, 444], // Bridge 1 East approach (Top-Right Island)
      [528, 828],  // Bridge 2 East approach (Center Island)
      [336, 828],  // Bridge 2 West approach (Bottom-Left Island)
      [360, 720],  // Outside Reindeer pen gate (Bottom-Left Island)
      [144, 1056], // Outside CHALLENGE 2 (Bottom-Left Island)
      [744, 720],  // Outside Gingerbread pen gate (Center Island)
    ];
    for (const [lx, ly] of lampSpots) {
      this.addShadow(lx, ly - 2, 22, 8, 0.22);
      this.add
        .image(lx, ly, 'xmas-lamp')
        .setOrigin(0.5, 1)
        .setDepth(ly);
      this.addBlock(lx - 8, ly - 10, 16, 10);
      addLight(lx, ly - 38, 0.5, true);
    }

    this.nightOverlay = this.add
      .renderTexture(0, 0, WORLD_W, WORLD_H)
      .setOrigin(0)
      .setDepth(98000);

    this.lightStamp = this.make.image({ key: 'light-mask', add: false }).setOrigin(0.5);

    this.refreshTimeOfDay();
    this.time.addEvent({
      delay: 30000,
      loop: true,
      callback: () => this.refreshTimeOfDay(),
    });
  }

  private refreshTimeOfDay() {
    this.nightAlpha = this.computeNightAlpha();
    const isDark = this.nightAlpha > 0.01;
    this.nightOverlay?.setVisible(isDark);
    const glowAlpha = Math.min(0.42, (this.nightAlpha / 0.62) * 0.42);
    for (const g of this.warmGlows) {
      g.setVisible(isDark).setAlpha(glowAlpha);
    }
  }

  private updateLighting() {
    if (!this.nightOverlay || !this.lightStamp || this.nightAlpha <= 0.01) return;

    this.nightOverlay.clear();
    this.nightOverlay.fill(0x163b85, this.nightAlpha * 0.56);

    // Player personal lantern halo
    this.lightStamp.setScale(0.6);
    this.nightOverlay.erase(
      this.lightStamp,
      this.player.x,
      this.player.y - 16,
    );

    // Building, bridge, present & house lights
    for (const src of this.lightSources) {
      this.lightStamp.setScale(src.scale);
      this.nightOverlay.erase(
        this.lightStamp,
        src.x,
        src.y,
      );
    }
  }
}
