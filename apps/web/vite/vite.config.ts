import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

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

export default defineConfig({
  // Relative asset URLs, so the build works at any subpath (GitHub Pages serves it under /<repo>/).
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
    extensions: webExtensions,
  },
  define: {
    __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
  },
  optimizeDeps: {
    include: ['react-native-web'],
    rolldownOptions: { resolve: { extensions: webExtensions } },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
});
