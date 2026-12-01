import type { ComponentProps } from 'react';
import { Platform } from 'react-native';
import type { SemanticColor } from '@universal-ds/tokens';
import { ActivityIndicator } from '../../lib/primitives';
import { useTokenColor } from '../../theme/use-token-color';

export type SpinnerProps = Omit<ComponentProps<typeof ActivityIndicator>, 'color'> & {
  /** Semantic color of the indicator. */
  tone?: SemanticColor;
};

/**
 * Loading indicator. On the web the stroke is a CSS variable, so it follows
 * `data-theme` subtrees; on native it resolves the token for the active scheme.
 */
export function Spinner({ tone = 'primary', ...props }: SpinnerProps) {
  const native = useTokenColor(tone);
  const color = Platform.OS === 'web' ? `var(--uds-${tone})` : native;
  return <ActivityIndicator aria-label="Loading" color={color} {...props} />;
}
