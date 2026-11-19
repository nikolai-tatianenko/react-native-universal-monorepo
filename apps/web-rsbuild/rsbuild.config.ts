import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

/** Rspack (webpack-compatible, Rust) build of the shared app via react-native-web. */
export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: { index: './src/main.tsx' },
    define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
  },
  resolve: {
    alias: { 'react-native$': 'react-native-web' },
    extensions: ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.jsx', '.json'],
  },
  html: {
    title: 'nt-ui · Rsbuild',
    mountId: 'root',
    meta: { description: 'nt-ui universal design system, rendered by Rsbuild (Rspack).' },
  },
  server: { port: 8080 },
});
