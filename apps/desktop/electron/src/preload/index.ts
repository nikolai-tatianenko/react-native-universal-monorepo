/**
 * Sandboxed preload: exposes a minimal, typed API (no raw ipcRenderer) to the
 * renderer as `window.udsElectron`. @universal-ds/platform detects it at runtime.
 */
import { contextBridge, ipcRenderer } from 'electron';
import {
  ELECTRON_CHANNELS,
  type ElectronBridgeApi,
  type ElectronDeviceInfo,
  type ElectronSecureApi,
} from '@universal-ds/platform/electron';

const C = ELECTRON_CHANNELS;
type Result<K extends keyof ElectronSecureApi> = ReturnType<ElectronSecureApi[K]>;

/** Secure API: keys and vault live in the main process; only results cross IPC. */
const secure: ElectronSecureApi = {
  getCapabilities: () => ipcRenderer.invoke(C.secureCapabilities) as Result<'getCapabilities'>,
  createSigningKey: (alias, requireBiometry) =>
    ipcRenderer.invoke(C.secureCreateKey, alias, requireBiometry) as Result<'createSigningKey'>,
  getPublicKey: (alias) => ipcRenderer.invoke(C.securePublicKey, alias) as Result<'getPublicKey'>,
  sign: (alias, payload, prompt) =>
    ipcRenderer.invoke(C.secureSign, alias, payload, prompt) as Result<'sign'>,
  deleteKey: (alias) => ipcRenderer.invoke(C.secureDeleteKey, alias) as Result<'deleteKey'>,
  vaultSet: (key, value, requireBiometry) =>
    ipcRenderer.invoke(C.secureVaultSet, key, value, requireBiometry) as Result<'vaultSet'>,
  vaultGet: (key, prompt) =>
    ipcRenderer.invoke(C.secureVaultGet, key, prompt) as Result<'vaultGet'>,
  vaultDelete: (key) => ipcRenderer.invoke(C.secureVaultDelete, key) as Result<'vaultDelete'>,
};

const api: ElectronBridgeApi = {
  getDeviceInfo: () =>
    ipcRenderer.invoke(ELECTRON_CHANNELS.deviceInfo) as Promise<ElectronDeviceInfo>,
  sha256: (input) => ipcRenderer.invoke(ELECTRON_CHANNELS.sha256, input) as Promise<string>,
  secure,
};

contextBridge.exposeInMainWorld('udsElectron', api);
