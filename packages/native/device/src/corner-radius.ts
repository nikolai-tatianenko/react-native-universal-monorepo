import type { StyleProp, ViewStyle } from 'react-native';

/** Last `borderRadius` in a (possibly nested) style prop, the way React Native merges styles. */
function borderRadiusOf(style: StyleProp<ViewStyle>): ViewStyle['borderRadius'] {
  if (!style || typeof style !== 'object') return undefined;
  if (Array.isArray(style)) {
    let radius: ViewStyle['borderRadius'];
    for (const item of style as readonly StyleProp<ViewStyle>[]) {
      const value = borderRadiusOf(item);
      if (value !== undefined) radius = value;
    }
    return radius;
  }
  return (style as ViewStyle).borderRadius;
}

/**
 * Corner radius for the native gradient: the explicit `cornerRadius` prop wins, otherwise
 * `style.borderRadius`. The native views draw their own background (CAGradientLayer,
 * GradientDrawable), so React Native's own border radius never reaches them. Only finite,
 * non-negative numbers are passed on; percentages are not supported natively.
 */
export function resolveCornerRadius(
  cornerRadius: number | undefined,
  style: StyleProp<ViewStyle>,
): number | undefined {
  const value = cornerRadius ?? borderRadiusOf(style);
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}
