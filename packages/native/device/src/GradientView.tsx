import type { ComponentType } from 'react';
import { View, type ViewProps } from 'react-native';
import { requireNativeView } from 'expo';
import { isAvailable } from './available';
import { resolveCornerRadius } from './corner-radius';

export interface GradientViewProps extends ViewProps {
  /** Two or more colors (hex), drawn along `angle`. */
  colors: string[];
  /** Angle in degrees; 0 is left → right, 90 is top → bottom. */
  angle?: number;
  /**
   * Corner radius in points. Defaults to `style.borderRadius`, which the native views would
   * otherwise ignore because they draw their own background.
   */
  cornerRadius?: number;
}

/**
 * Native linear gradient (CAGradientLayer on iOS, GradientDrawable on Android),
 * rendered as a Fabric component by the Expo Modules view API. Falls back to a
 * solid View using the first color when the module is not linked.
 */
const NativeGradient: ComponentType<GradientViewProps> | null = isAvailable
  ? requireNativeView<GradientViewProps>('UdsDevice')
  : null;

export function GradientView({ colors, cornerRadius, style, ...props }: GradientViewProps) {
  const radius = resolveCornerRadius(cornerRadius, style);
  if (NativeGradient) {
    return <NativeGradient colors={colors} cornerRadius={radius} style={style} {...props} />;
  }
  return (
    <View
      style={[
        { backgroundColor: colors[0] },
        style,
        radius === undefined ? null : { borderRadius: radius },
      ]}
      {...props}
    />
  );
}
