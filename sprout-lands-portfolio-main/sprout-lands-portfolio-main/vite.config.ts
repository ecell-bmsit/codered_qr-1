import path from 'path';
import fs from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode, isSsrBuild }) => {
    const env = loadEnv(mode, '.', '');
    return {
      publicDir: mode === 'portal' ? false : 'public',
      server: {
        port: 4242,
        host: '0.0.0.0',
      },
      plugins: [react(), mode === 'portal' && {
        name: 'portal-game-assets',
        enforce: 'pre',
        transformIndexHtml: {
          order: 'pre',
          handler: () => fs.readFileSync(path.resolve(__dirname, 'portal/index.html'), 'utf8'),
        },
        buildStart() {
          // Only ship the game sprites, audio and font. The upstream public folder also contains personal photos.
          const files = [
            'assets/fonts/PressStart2P-Regular.ttf', 'assets/characters/player.png',
            'assets/sprout-lands/Characters/Free Chicken Sprites.png',
            'assets/sprout-lands/Characters/Free Cow Sprites.png',
            ...['Water', 'Grass', 'Tilled_Dirt_Wide_v2', 'Hills'].map(name => 'assets/sprout-lands/Tilesets/' + name + '.png'),
            ...['projeler', 'sosyal', 'galeri'].map(name => 'assets/buildings/' + name + '-en.png'),
            'assets/village/atlas.png', 'assets/village/atlas.json', 'audio/good-morning.mp3',
            ...fs.readdirSync('public/audio/sfx').filter(f => f.endsWith('.mp3')).map(f => 'audio/sfx/' + f),
          ];
          for (const fileName of files) {
            this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(path.join('public', fileName)) });
          }
        },
        transform(code, id) {
          if (id.includes('node_modules') || !/\.tsx?$/.test(id)) return;
          return code.replace(/(["'`])\/assets\//g, '$1/sprout-village/assets/')
            .replaceAll('/audio/', '/sprout-village/audio/')
            .replace('detectLang(window.location.pathname)', "'en'");
        },
      }],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      build: isSsrBuild ? undefined : {
        rollupOptions: {
          // Oyun (/) ve profesyonel görünüm (/professional) ayrı girişler: /professional Phaser'ı hiç yüklemez.
          input: mode === 'portal' ? path.resolve(__dirname, 'index.html') : {
            main: path.resolve(__dirname, 'index.html'),
            professional: path.resolve(__dirname, 'professional/index.html'),
          },
        },
      },
    };
});
