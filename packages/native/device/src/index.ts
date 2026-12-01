import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeDeviceInfo {
  os: string;
  osVersion: string;
  model: string;
}

export type ImpactStyle = 'light' | 'medium' | 'heavy';

interface UdsDeviceNativeModule {
  getDeviceInfo(): NativeDeviceInfo;
  impactAsync(style: ImpactStyle): Promise<boolean>;
}

const UdsDevice = requireOptionalNativeModule<UdsDeviceNativeModule>('UdsDevice');

export { isAvailable } from './available';

/** Synchronous device info from Swift/Kotlin, or null when not linked. */
export function getDeviceInfo(): NativeDeviceInfo | null {
  return UdsDevice ? UdsDevice.getDeviceInfo() : null;
}

/** Haptic impact. Resolves false when unsupported or not linked. */
export function impact(style: ImpactStyle): Promise<boolean> {
  return UdsDevice ? UdsDevice.impactAsync(style) : Promise.resolve(false);
}

export { GradientView, type GradientViewProps } from './GradientView';
