// @ts-check
const { getDefaultConfig } = require('expo/metro-config');
const { withNativewind } = require('nativewind/metro');

/**
 * Expo's default config already understands pnpm workspaces (watchFolders,
 * nodeModulesPaths). NativeWind compiles global.css with Tailwind v4 and
 * react-native-css at build time.
 */
const config = getDefaultConfig(__dirname);

module.exports = withNativewind(config, {
  // Match the web: 1rem = 16px, so spacing/type tokens are identical everywhere.
  inlineRem: 16,
  typescriptEnvPath: 'nativewind-env.d.ts',
  warnings: process.env.NATIVEWIND_WARNINGS === 'verbose' ? 'verbose' : 'summary',
});
