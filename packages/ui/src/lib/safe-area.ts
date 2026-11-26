/**
 * Web implementation: browsers expose no safe-area insets to JS, and overlays
 * already sit inside the viewport, so every inset is 0.
 */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const ZERO: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Safe-area insets of the screen edges (notch, home indicator, status bar). */
export function useSafeAreaInsets(): Insets {
  return ZERO;
}
