/**
 * Contract between the Electron preload script (which exposes `window.ntElectron`
 * through contextBridge) and the renderer. Shared so both sides stay in sync.
 */
import type { DeviceInfo } from './types';

export const ELECTRON_CHANNELS = {
  deviceInfo: 'nt:device-info',
  sha256: 'nt:sha256',
} as const;

export type ElectronDeviceInfo = Omit<DeviceInfo, 'runtime'>;

export interface ElectronBridgeApi {
  getDeviceInfo(): Promise<ElectronDeviceInfo>;
  sha256(input: string): Promise<string>;
}

declare global {
  interface Window {
    ntElectron?: ElectronBridgeApi;
  }
}
