export const WEB_TARGETS = [
  { name: 'Vite', host: 'Vite', url: 'http://127.0.0.1:4173' },
  { name: 'Rsbuild', host: 'Rsbuild', url: 'http://127.0.0.1:4174' },
  { name: 'Next.js', host: 'Next.js', url: 'http://127.0.0.1:4175' },
  { name: 'Expo web', host: 'Expo · Web', url: 'http://127.0.0.1:4176' },
] as const;

export const STORYBOOK_PORT = Number(process.env.E2E_STORYBOOK_PORT ?? '4177');
if (!Number.isInteger(STORYBOOK_PORT) || STORYBOOK_PORT < 1 || STORYBOOK_PORT > 65535) {
  throw new Error('E2E_STORYBOOK_PORT must be an integer from 1 to 65535');
}
export const STORYBOOK_URL = `http://127.0.0.1:${STORYBOOK_PORT}`;

/** SHA-256("hello, universal world"), the Device lab's default input. */
export const DEFAULT_HASH = '95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3';
