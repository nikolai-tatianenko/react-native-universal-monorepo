import { tokens, type SemanticColor } from '@nt-ui/tokens';
import { useResolvedColorScheme } from './color-scheme';

/**
 * Resolve a semantic color to a concrete value for APIs that cannot take a
 * className (ActivityIndicator color, Switch tint, charts, native views).
 */
export function useTokenColor(name: SemanticColor): string {
  return tokens.color[useResolvedColorScheme()][name];
}
