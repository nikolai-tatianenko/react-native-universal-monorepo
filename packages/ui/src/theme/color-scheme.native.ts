/**
 * Native implementation: react-native-css evaluates `prefers-color-scheme`
 * against Appearance, so overriding Appearance switches every token.
 */
import { Appearance, useColorScheme } from 'react-native';
import type { ColorSchemePreference, ResolvedColorScheme } from './types';

let preference: ColorSchemePreference = 'system';

export function setColorScheme(next: ColorSchemePreference): void {
  preference = next;
  Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
}

export function getColorSchemePreference(): ColorSchemePreference {
  return preference;
}

export function useResolvedColorScheme(): ResolvedColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}
