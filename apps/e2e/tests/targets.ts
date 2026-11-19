export const WEB_TARGETS = [
  { name: 'Vite', host: 'Vite', url: 'http://127.0.0.1:4173' },
  { name: 'Rsbuild', host: 'Rsbuild', url: 'http://127.0.0.1:4174' },
  { name: 'Next.js', host: 'Next.js', url: 'http://127.0.0.1:4175' },
  { name: 'Expo web', host: 'Expo · Web', url: 'http://127.0.0.1:4176' },
] as const;

export const STORYBOOK_URL = 'http://127.0.0.1:4177';

/** SHA-256("hello, universal world"), the Device lab's default input. */
export const DEFAULT_HASH = '95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3';
