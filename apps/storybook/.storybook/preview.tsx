import type { Preview } from '@storybook/react-native-web-vite';
import { withThemeByDataAttribute } from '@storybook/addon-themes';
import '../src/global.css';

const preview: Preview = {
  parameters: {
    layout: 'centered',
    controls: { expanded: true },
    a11y: { test: 'error' },
    backgrounds: { disable: true },
  },
  decorators: [
    // Same mechanism apps use: data-theme on <html> drives every semantic token.
    withThemeByDataAttribute({
      themes: { light: 'light', dark: 'dark' },
      defaultTheme: 'light',
      attributeName: 'data-theme',
    }),
  ],
  tags: ['autodocs'],
};

export default preview;
