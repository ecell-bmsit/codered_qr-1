import React, { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { motion } from 'framer-motion';
import { VillageScene } from '../game/VillageScene';
import { useApp } from './AppContext';
import { translations } from '../data/i18n';
import { TouchJoystick } from './TouchJoystick';

const isCoarse =
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export const VillageHub: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const { lang, setCurrentView } = useApp();
  const t = translations[lang];
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const w = containerRef.current.clientWidth || window.innerWidth || 1280;
    const h = containerRef.current.clientHeight || window.innerHeight || 800;

    const makeConfig = (type: number): Phaser.Types.Core.GameConfig => ({
      type,
      parent: containerRef.current!,
      width: w,
      height: h,
      pixelArt: true,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
          debugBodyColor: 0xff0000,
          debugStaticBodyColor: 0xff0000,
          debugShowVelocity: false,
        },
      },
      scene: new VillageScene(lang, (view) => setCurrentView(view)),
      backgroundColor: '#1a1a1a',
    });

    let game: Phaser.Game;
    try {
      game = new Phaser.Game(makeConfig(Phaser.AUTO));
    } catch {
      game = new Phaser.Game(makeConfig(Phaser.CANVAS));
    }
    gameRef.current = game;

    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __village: Phaser.Game }).__village = game;
    }

    const fadeTimer = window.setTimeout(() => setReady(true), 300);

    const onResize = () => {
      if (!containerRef.current || !gameRef.current) return;
      const nw = containerRef.current.clientWidth || window.innerWidth;
      const nh = containerRef.current.clientHeight || window.innerHeight;
      gameRef.current.scale.resize(nw, nh);
    };
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(containerRef.current);

    return () => {
      window.clearTimeout(fadeTimer);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [lang, setCurrentView]);

  const handleJoystick = (x: number, y: number) => {
    if (!gameRef.current) return;
    const scene = gameRef.current.scene.getScene('HubScene') as VillageScene | undefined;
    scene?.updateJoystick(x, y);
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#0b1f18]">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ duration: 0.5 }}
        ref={containerRef}
        className="h-full w-full"
      />

      {isCoarse && <TouchJoystick onMove={handleJoystick} />}

      <div
        className={`pointer-events-none absolute bottom-12 left-12 z-10 hidden ${
          isCoarse ? '' : 'md:block'
        }`}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/40 px-4 py-2 backdrop-blur-md">
            <div className="flex gap-1">
              {['W', 'A', 'S', 'D'].map((k) => (
                <span
                  key={k}
                  className="flex h-6 w-6 items-center justify-center rounded border border-white/20 bg-white/5 text-[10px] font-bold text-white"
                >
                  {k}
                </span>
              ))}
            </div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-gray-200">
              {t.walk}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
