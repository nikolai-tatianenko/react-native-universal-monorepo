import { defineConfig } from 'vitest/config';

/**
 * Components are tested through react-native-web in jsdom: the same code path
 * every web target (Vite, Next.js, Rsbuild, Electron, Tauri) uses.
 */
export default defineConfig({
  resolve: {
    alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
    extensions: ['.web.tsx', '.web.ts', '.tsx', '.ts', '.web.js', '.js', '.mjs', '.json'],
  },
  define: {
    __DEV__: 'true',
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    server: {
      deps: {
        // Transform these so the react-native -> react-native-web alias applies.
        inline: ['react-native-css', 'react-native-web'],
      },
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.stories.tsx', 'src/**/index.ts'],
    },
  },
});
