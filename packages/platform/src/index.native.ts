/**
 * React Native entry. Each capability prefers the native implementation and
 * falls back to portable TypeScript when the native module is not linked
 * (e.g. Expo Go, or a test environment).
 */
import { Platform } from 'react-native';
import { sha256 as nativeSha256 } from '@universal-ds/native-crypto';
import { getDeviceInfo as nativeDeviceInfo, impact } from '@universal-ds/native-device';
import { secure } from '@universal-ds/native-secure';
import { sha256Hex } from './sha256';
import { timed } from './timing';
import type { DeviceInfo, PlatformBridge } from './types';

const runtime = Platform.OS === 'ios' ? 'ios' : 'android';

function jsEngine(): string {
  const hermes = 'HermesInternal' in globalThis ? 'Hermes' : 'JSC';
  const { major, minor } = Platform.constants.reactNativeVersion;
  return `React Native ${major}.${minor} · ${hermes}`;
}

let bridge: PlatformBridge | undefined;

export function getPlatform(): PlatformBridge {
  bridge ??= {
    runtime,
    getDeviceInfo(): Promise<DeviceInfo> {
      const native = nativeDeviceInfo();
      return Promise.resolve({
        runtime,
        os: native?.os ?? (runtime === 'ios' ? 'iOS' : 'Android'),
        osVersion: native?.osVersion ?? String(Platform.Version),
        model: native?.model ?? 'Unknown device',
        engine: jsEngine(),
      });
    },
    sha256(input) {
      const viaCpp = nativeSha256(input);
      if (viaCpp !== null) return timed('C++ TurboModule (JSI, sync)', () => viaCpp);
      return timed('TypeScript fallback', () => sha256Hex(input));
    },
    haptic: (style) => impact(style),
    // Secure Enclave / Android Keystore; rejects `unsupported` when not linked (Expo Go).
    secure,
  };
  return bridge;
}

export const detectBridge = getPlatform;
export { sha256Hex, SHA256_VECTORS } from './sha256';
export { SecureError, isSecureError, verify } from '@universal-ds/native-secure/portable';
export type * from './types';
