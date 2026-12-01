/**
 * Contract between the Electron preload script (which exposes `window.udsElectron`
 * through contextBridge) and the renderer. Shared so both sides stay in sync.
 */
import type { DeviceInfo } from './types';

export const ELECTRON_CHANNELS = {
  deviceInfo: 'uds:device-info',
  sha256: 'uds:sha256',
} as const;

export type ElectronDeviceInfo = Omit<DeviceInfo, 'runtime'>;

export interface ElectronBridgeApi {
  getDeviceInfo(): Promise<ElectronDeviceInfo>;
  sha256(input: string): Promise<string>;
}

declare global {
  interface Window {
    udsElectron?: ElectronBridgeApi;
  }
}
