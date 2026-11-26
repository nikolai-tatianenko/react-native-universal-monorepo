/**
 * Native implementation: reads the insets published by
 * react-native-safe-area-context's <SafeAreaProvider>. The context (not the
 * throwing `useSafeAreaInsets` hook) is used so that an app without a
 * provider still renders, just without insets. The package itself is a
 * required peer: Metro resolves this import whenever the app bundles.
 */
import { useContext } from 'react';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

/** Same shape as the web `Insets` (this file shadows `./safe-area` on native). */
export type Insets = EdgeInsets;

const ZERO: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Safe-area insets of the screen edges (notch, home indicator, status bar). */
export function useSafeAreaInsets(): Insets {
  return useContext(SafeAreaInsetsContext) ?? ZERO;
}
