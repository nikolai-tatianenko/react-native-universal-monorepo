import type { ComponentType } from 'react';
import { View, type ViewProps } from 'react-native';
import { requireNativeView } from 'expo';
import { isAvailable } from './available';

export interface GradientViewProps extends ViewProps {
  /** Two or more colors (hex), drawn along `angle`. */
  colors: string[];
  /** Angle in degrees; 0 is left → right, 90 is top → bottom. */
  angle?: number;
}

/**
 * Native linear gradient (CAGradientLayer on iOS, GradientDrawable on Android),
 * rendered as a Fabric component by the Expo Modules view API. Falls back to a
 * solid View using the first color when the module is not linked.
 */
const NativeGradient: ComponentType<GradientViewProps> | null = isAvailable
  ? requireNativeView<GradientViewProps>('NtDevice')
  : null;

export function GradientView({ colors, style, ...props }: GradientViewProps) {
  if (NativeGradient) return <NativeGradient colors={colors} style={style} {...props} />;
  return <View style={[{ backgroundColor: colors[0] }, style]} {...props} />;
}
