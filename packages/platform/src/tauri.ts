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
  };
}
