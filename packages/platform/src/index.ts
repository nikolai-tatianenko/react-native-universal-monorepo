/**
 * Web-family entry (browsers, Next.js, Electron renderer, Tauri webview,
 * extensions). The host is detected at runtime; React Native resolves
 * `index.native.ts` instead.
 */
import { createElectronBridge } from './electron';
import { createTauriBridge } from './tauri';
import type { PlatformBridge } from './types';
import { createWebBridge } from './web';

let bridge: PlatformBridge | undefined;

export function detectBridge(): PlatformBridge {
  if (typeof window !== 'undefined') {
    if (window.__TAURI_INTERNALS__) return createTauriBridge(window.__TAURI_INTERNALS__);
    if (window.udsElectron) return createElectronBridge(window.udsElectron);
  }
  return createWebBridge();
}

/** The bridge for the current host (created lazily, SSR-safe). */
export function getPlatform(): PlatformBridge {
  bridge ??= detectBridge();
  return bridge;
}

export { createElectronBridge } from './electron';
export { createTauriBridge } from './tauri';
export { createWebBridge } from './web';
export { createElectronSecure } from './electron';
export { createTauriSecure } from './tauri';
export {
  createIndexedDbSecureStore,
  createMemorySecureStore,
  createWebSecure,
  type SecureStoreName,
  type SecureWebStore,
  type WebSecureOptions,
} from './secure-web';
export { SecureError, isSecureError, verify } from '@universal-ds/native-secure/portable';
export { sha256Hex, SHA256_VECTORS } from './sha256';
export type * from './types';
