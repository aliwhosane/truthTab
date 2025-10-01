import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync, existsSync, mkdirSync } from 'fs';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        background: resolve(__dirname, 'src/background/background.ts'),
        'content-scripts': resolve(__dirname, 'src/content-scripts/index.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          return chunkInfo.name === 'popup' ? 'popup.js' : '[name].js';
        },
        chunkFileNames: '[name].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.html')) {
            return '[name].[ext]';
          }
          return 'assets/[name].[ext]';
        },
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: process.env.NODE_ENV === 'development',
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@/shared': resolve(__dirname, './src/shared'),
      '@/content-scripts': resolve(__dirname, './src/content-scripts'),
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
  },
  plugins: [
    {
      name: 'copy-manifest',
      writeBundle() {
        const sourceManifest = resolve(__dirname, 'public/manifest.json');
        const targetManifest = resolve(__dirname, 'dist/manifest.json');

        // Ensure dist directory exists
        if (!existsSync(resolve(__dirname, 'dist'))) {
          mkdirSync(resolve(__dirname, 'dist'), { recursive: true });
        }

        copyFileSync(sourceManifest, targetManifest);
        console.log('✅ Copied manifest.json to dist/');
      },
    },
  ],
});