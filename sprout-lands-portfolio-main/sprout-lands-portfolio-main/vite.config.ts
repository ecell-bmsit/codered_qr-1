import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode, isSsrBuild }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 4242,
        host: '0.0.0.0',
      },
      plugins: [react(), mode === 'portal' && {
        name: 'portal-game-assets',
        enforce: 'pre',
        transform(code, id) {
          if (id.includes('node_modules') || !/\.tsx?$/.test(id)) return;
          return code.replace(/(["'`])\/assets\//g, '$1/sprout-village/assets/')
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
          input: {
            main: path.resolve(__dirname, 'index.html'),
            professional: path.resolve(__dirname, 'professional/index.html'),
          },
        },
      },
    };
});
