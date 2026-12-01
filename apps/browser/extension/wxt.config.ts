import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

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

// https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'universal-ds',
    description: 'universal-ds universal design system as a browser extension popup.',
    permissions: [],
  },
  vite: () => ({
    plugins: [tailwindcss()],
    resolve: {
      alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
      extensions: webExtensions,
    },
    define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
  }),
});
