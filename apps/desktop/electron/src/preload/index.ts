/**
 * Sandboxed preload: exposes a minimal, typed API (no raw ipcRenderer) to the
 * renderer as `window.ntElectron`. @nt-ui/platform detects it at runtime.
 */
import { contextBridge, ipcRenderer } from 'electron';
import {
  ELECTRON_CHANNELS,
  type ElectronBridgeApi,
  type ElectronDeviceInfo,
} from '@nt-ui/platform/electron';

const api: ElectronBridgeApi = {
  getDeviceInfo: () =>
    ipcRenderer.invoke(ELECTRON_CHANNELS.deviceInfo) as Promise<ElectronDeviceInfo>,
  sha256: (input) => ipcRenderer.invoke(ELECTRON_CHANNELS.sha256, input) as Promise<string>,
};

contextBridge.exposeInMainWorld('ntElectron', api);
