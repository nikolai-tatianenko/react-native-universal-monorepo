import type { StorybookConfig } from '@storybook/react-native-web-vite';
import tailwindcss from '@tailwindcss/vite';

/**
 * Web Storybook for the universal component library. Components render through
 * react-native-web, the same path used by every web/desktop target.
 */
const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../../../../packages/ui/src/**/*.stories.@(ts|tsx)'],
  addons: [
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    '@storybook/addon-themes',
    // Local addon: every story on one pan/zoom board (light + dark, 3 viewports).
    '@universal-ds/storybook-addon-canvas',
  ],
  framework: {
    name: '@storybook/react-native-web-vite',
    options: {},
  },
  core: { disableTelemetry: true },
  viteFinal: (viteConfig) => ({
    ...viteConfig,
    plugins: [...(viteConfig.plugins ?? []), tailwindcss()],
  }),
};

export default config;
