import { View, type ViewStyle } from 'react-native';
import type { GradientViewProps } from './GradientView';

export type { GradientViewProps } from './GradientView';

/** Web: the same API rendered as a CSS linear-gradient (no native module needed). */
export function GradientView({ colors, angle = 0, style, ...props }: GradientViewProps) {
  const gradient = {
    backgroundImage: `linear-gradient(${String(angle + 90)}deg, ${colors.join(', ')})`,
  } as ViewStyle;
  return <View style={[gradient, style]} {...props} />;
}
