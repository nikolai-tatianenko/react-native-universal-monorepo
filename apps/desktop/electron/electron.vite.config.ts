import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';
import { resolve } from 'node:path';

const webExtensions = [
  '.web.tsx',
  '.web.ts',
  '.web.js',
  '.tsx',
  '.ts',
  '.mjs',
  '.js',
  '.jsx',
  '.json',
];

// Workspace packages ship TypeScript source, and a sandboxed preload may only
// require('electron'), so they are bundled rather than externalized.
const bundleWorkspace = { exclude: ['@universal-ds/platform', '@universal-ds/native-secure'] };

export default defineConfig({
  main: {
    build: {
      externalizeDeps: bundleWorkspace,
      rollupOptions: { input: resolve(__dirname, 'src/main/index.ts') },
    },
  },
  preload: {
    build: {
      externalizeDeps: bundleWorkspace,
      rollupOptions: { input: resolve(__dirname, 'src/preload/index.ts') },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
      extensions: webExtensions,
    },
    define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
    build: {
      // electron-vite leaves every bundle unminified by default; the renderer is the one that
      // carries React, react-native-web and the UI kit (~1 MB unminified).
      minify: true,
      rollupOptions: { input: resolve(__dirname, 'src/renderer/index.html') },
    },
  },
});
