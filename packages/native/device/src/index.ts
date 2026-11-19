import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeDeviceInfo {
  os: string;
  osVersion: string;
  model: string;
}

export type ImpactStyle = 'light' | 'medium' | 'heavy';

interface NtDeviceNativeModule {
  getDeviceInfo(): NativeDeviceInfo;
  impactAsync(style: ImpactStyle): Promise<boolean>;
}

const NtDevice = requireOptionalNativeModule<NtDeviceNativeModule>('NtDevice');

export { isAvailable } from './available';

/** Synchronous device info from Swift/Kotlin, or null when not linked. */
export function getDeviceInfo(): NativeDeviceInfo | null {
  return NtDevice ? NtDevice.getDeviceInfo() : null;
}

/** Haptic impact. Resolves false when unsupported or not linked. */
export function impact(style: ImpactStyle): Promise<boolean> {
  return NtDevice ? NtDevice.impactAsync(style) : Promise.resolve(false);
}

export { GradientView, type GradientViewProps } from './GradientView';
