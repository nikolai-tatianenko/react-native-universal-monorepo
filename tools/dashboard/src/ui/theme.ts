import { createContext, useContext } from 'react';

export type ThemeName = 'dark' | 'light';

export const THEMES = {
  dark: {
    background: '#10141c',
    surface: '#1b2230',
    hover: '#2b3548',
    selected: '#21375c',
    text: '#e6eaf2',
    muted: '#9ba7bb',
    border: '#3a465c',
    accent: '#7aa2f7',
    success: '#7fd88f',
    warning: '#f0c36d',
    danger: '#f28b8b',
  },
  light: {
    background: '#f7f8fb',
    surface: '#e8ecf3',
    hover: '#d3dbe8',
    selected: '#c9dbfa',
    text: '#172033',
    muted: '#4c586b',
    border: '#8c99ad',
    accent: '#1d4ed8',
    success: '#14602c',
    warning: '#754600',
    danger: '#a11a1a',
  },
} as const;

export type Theme = { readonly [Key in keyof (typeof THEMES)['dark']]: string };

/** `DASH_THEME` wins; otherwise COLORFGBG, which iTerm and several other terminals set. */
export function detectTheme(env: NodeJS.ProcessEnv): ThemeName {
  if (env.DASH_THEME === 'light' || env.DASH_THEME === 'dark') return env.DASH_THEME;
  const background = env.COLORFGBG?.split(';').pop();
  return background === '7' || background === '15' ? 'light' : 'dark';
}

export const ThemeContext = createContext<Theme>(THEMES.dark);
export const useTheme = () => useContext(ThemeContext);
