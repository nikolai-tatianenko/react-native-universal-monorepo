import { View, type ViewStyle } from 'react-native';
import type { GradientViewProps } from './GradientView';
import { resolveCornerRadius } from './corner-radius';

export type { GradientViewProps } from './GradientView';

/** Web: the same API rendered as a CSS linear-gradient (no native module needed). */
export function GradientView({
  colors,
  angle = 0,
  cornerRadius,
  style,
  ...props
}: GradientViewProps) {
  const gradient = {
    backgroundImage: `linear-gradient(${String(angle + 90)}deg, ${colors.join(', ')})`,
  } as ViewStyle;
  const radius = resolveCornerRadius(cornerRadius, style);
  // react-native-web turns borderRadius into CSS border-radius; overflow keeps children inside.
  const corners: ViewStyle | null =
    radius === undefined ? null : { borderRadius: radius, overflow: 'hidden' };
  return <View style={[gradient, style, corners]} {...props} />;
}
