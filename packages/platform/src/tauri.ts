import {
  verify,
  type Capabilities,
  type SecureApi,
  type SigningKey,
} from '@universal-ds/native-secure/portable';
import { secureCall } from './secure-common';
import { timed } from './timing';
import type { DeviceInfo, PlatformBridge } from './types';

/** Minimal shape of Tauri v2's IPC entry point (what @tauri-apps/api wraps). */
export interface TauriInternals {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
  }
}

/**
 * Webview side of the secure API: each call is a Rust `secure_*` command
 * (p256 + aes-gcm, software-backed). Rust rejects with `{ code, message }`,
 * which keeps its contract code. `verify` stays local and pure.
 *
 * @param tauri - Tauri's IPC entry point.
 */
export function createTauriSecure(tauri: TauriInternals): SecureApi {
  const invoke = <T>(command: string, args?: Record<string, unknown>) =>
    tauri.invoke<T>(command, args);
  return {
    getCapabilities: () => secureCall(null, () => invoke<Capabilities>('secure_capabilities')),
    createSigningKey: (alias, opts) =>
      secureCall(['alias', alias], () =>
        invoke<SigningKey>('secure_create_key', {
          alias,
          requireBiometry: opts?.requireBiometry ?? false,
        }),
      ),
    getPublicKey: (alias) =>
      secureCall(['alias', alias], () => invoke<string | null>('secure_public_key', { alias })),
    sign: (alias, payload, opts) =>
      secureCall(['alias', alias], () =>
        invoke<string>('secure_sign', { alias, payload, prompt: opts?.prompt ?? null }),
      ),
    deleteKey: (alias) =>
      secureCall(['alias', alias], () => invoke<boolean>('secure_delete_key', { alias })),
    vault: {
      set: (key, value, opts) =>
        secureCall(['key', key], async () => {
          await invoke<null>('secure_vault_set', {
            key,
            value,
            requireBiometry: opts?.requireBiometry ?? false,
          });
        }),
      get: (key, opts) =>
        secureCall(['key', key], () =>
          invoke<string | null>('secure_vault_get', { key, prompt: opts?.prompt ?? null }),
        ),
      delete: (key) =>
        secureCall(['key', key], () => invoke<boolean>('secure_vault_delete', { key })),
    },
    verify,
  };
}

/** Webview-side bridge: every call is a Rust `#[tauri::command]`. */
export function createTauriBridge(tauri: TauriInternals): PlatformBridge {
  return {
    runtime: 'tauri',
    async getDeviceInfo() {
      const info = await tauri.invoke<Omit<DeviceInfo, 'runtime'>>('device_info');
      return { runtime: 'tauri', ...info };
    },
    sha256: (input) =>
      timed('Rust (Tauri command)', () => tauri.invoke<string>('sha256', { input })),
    haptic: () => Promise.resolve(false),
    secure: createTauriSecure(tauri),
  };
}
