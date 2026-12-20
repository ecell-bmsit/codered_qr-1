import React from 'react';
import { createRoot } from 'react-dom/client';
import Phaser from 'phaser';
import { GameScene } from '../components/Hub/GameScene';
import { VirtualJoystick } from '../components/Hub/VirtualJoystick';
import { startMusicIfEnabled } from '../components/UI/music';
import './game.css';

const touch = matchMedia('(pointer: coarse)').matches;
const controls = createRoot(document.getElementById('controls')!);
const scene = new GameScene(route => {
  // A restored page would otherwise resume with the player hidden mid-transition.
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); }, { once: true });
  window.parent.location.assign(route);
});

async function start() {
  await document.fonts.load('12px PressStart2P').catch(() => {});
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent: 'game', pixelArt: true, backgroundColor: '#081532',
    scale: { mode: Phaser.Scale.RESIZE, width: innerWidth, height: innerHeight },
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
    scene,
    callbacks: {
      preBoot: game => game.events.once('village-ready', () => {
        document.getElementById('loading')?.remove();
        controls.render(<>
          {touch && <VirtualJoystick onMove={(x, y) => scene.updateJoystick(x, y)} />}
          <div id="hint">{touch ? 'Drag below to move' : 'WASD or arrow keys to move'} &middot; Walk up to a door to enter</div>
        </>);
        window.focus();
      }),
    },
  });
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __village: game });
  startMusicIfEnabled();
}
void start();
