/**
 * Web implementation. The `data-theme` attribute on <html> is the single source
 * of truth (it is what @universal-ds/tokens/colors.web.css keys off), so changes made
 * by anyone (this API, Storybook's toolbar, a server-rendered attribute) are
 * observed and propagated to React.
 */
import { useSyncExternalStore } from 'react';
import type { ColorSchemePreference, ResolvedColorScheme } from './types';

const root = () => (typeof document === 'undefined' ? undefined : document.documentElement);

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : undefined;

export function getColorSchemePreference(): ColorSchemePreference {
  const attr = root()?.dataset.theme;
  return attr === 'light' || attr === 'dark' ? attr : 'system';
}

function resolve(): ResolvedColorScheme {
  const preference = getColorSchemePreference();
  if (preference !== 'system') return preference;
  return media()?.matches ? 'dark' : 'light';
}

export function setColorScheme(next: ColorSchemePreference): void {
  const el = root();
  if (!el) return;
  if (next === 'system') delete el.dataset.theme;
  else el.dataset.theme = next;
}

function subscribe(listener: () => void) {
  const mq = media();
  mq?.addEventListener('change', listener);
  const el = root();
  const observer =
    el && typeof MutationObserver !== 'undefined' ? new MutationObserver(listener) : undefined;
  if (el) observer?.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    mq?.removeEventListener('change', listener);
    observer?.disconnect();
  };
}

/** The color scheme currently applied (preference resolved against the OS). */
export function useResolvedColorScheme(): ResolvedColorScheme {
  return useSyncExternalStore(subscribe, resolve, () => 'light');
}
