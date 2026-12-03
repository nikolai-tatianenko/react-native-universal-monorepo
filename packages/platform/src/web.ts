import { createWebSecure } from './secure-web';
import { sha256Hex, toHex } from './sha256';
import { timed } from './timing';
import type { DeviceInfo, HapticStyle, PlatformBridge } from './types';

const VIBRATION_MS: Record<HapticStyle, number> = { light: 10, medium: 20, heavy: 40 };

interface UADataBrand {
  brand: string;
  version: string;
}
interface NavigatorUAData {
  platform?: string;
  brands?: UADataBrand[];
}

const OS_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Android/, 'Android'],
  [/iPhone|iPad|iOS/, 'iOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

export function describeUserAgent(userAgent: string, uaData?: NavigatorUAData) {
  const os = uaData?.platform ?? OS_PATTERNS.find(([re]) => re.test(userAgent))?.[1] ?? 'Unknown';
  const brand = uaData?.brands?.find((b) => !/Not.?A.?Brand|Chromium/i.test(b.brand));
  const match = /(Firefox|Edg|Chrome|Safari)\/([\d.]+)/.exec(userAgent);
  const engine = brand
    ? `${brand.brand} ${brand.version}`
    : match
      ? `${match[1] ?? ''} ${match[2] ?? ''}`
      : 'Browser';
  return { os, engine };
}

export function createWebBridge(): PlatformBridge {
  return {
    runtime: 'web',

    getDeviceInfo(): Promise<DeviceInfo> {
      const nav: (Navigator & { userAgentData?: NavigatorUAData }) | undefined =
        typeof navigator === 'undefined' ? undefined : navigator;
      const { os, engine } = describeUserAgent(nav?.userAgent ?? 'unknown', nav?.userAgentData);
      return Promise.resolve({ runtime: 'web', os, osVersion: '', model: 'Web browser', engine });
    },

    sha256(input) {
      const subtle = (globalThis.crypto as Crypto | undefined)?.subtle;
      if (subtle) {
        return timed('WebCrypto (SubtleCrypto)', async () => {
          const digest = await subtle.digest('SHA-256', new TextEncoder().encode(input));
          return toHex(new Uint8Array(digest));
        });
      }
      return timed('TypeScript', () => sha256Hex(input));
    },

    haptic(style) {
      const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator;
      return Promise.resolve(canVibrate ? navigator.vibrate(VIBRATION_MS[style]) : false);
    },

    secure: createWebSecure(),
  };
}
