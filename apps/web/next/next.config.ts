import type { NextConfig } from 'next';

const webExtensions = [
  '.web.tsx',
  '.web.ts',
  '.web.js',
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.mjs',
  '.json',
];

/**
 * React Native components render through react-native-web. Workspace packages
 * ship TypeScript source and are compiled by Next ("just-in-time" packages).
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@universal-ds/app',
    '@universal-ds/native-secure',
    '@universal-ds/platform',
    '@universal-ds/tokens',
    '@universal-ds/ui',
    'react-native-css',
    'react-native-web',
  ],
  turbopack: {
    resolveAlias: { 'react-native': 'react-native-web' },
    resolveExtensions: webExtensions,
  },
};

export default nextConfig;
