/**
 * Contract between the Electron preload script (which exposes `window.udsElectron`
 * through contextBridge) and the renderer. Shared so both sides stay in sync.
 */
import type {
  Capabilities,
  SecureErrorCode,
  SigningKey,
} from '@universal-ds/native-secure/portable';
import type { DeviceInfo } from './types';

export const ELECTRON_CHANNELS = {
  deviceInfo: 'uds:device-info',
  sha256: 'uds:sha256',
  secureCapabilities: 'uds:secure:capabilities',
  secureCreateKey: 'uds:secure:create-key',
  securePublicKey: 'uds:secure:public-key',
  secureSign: 'uds:secure:sign',
  secureDeleteKey: 'uds:secure:delete-key',
  secureVaultSet: 'uds:secure:vault-set',
  secureVaultGet: 'uds:secure:vault-get',
  secureVaultDelete: 'uds:secure:vault-delete',
} as const;

export type ElectronDeviceInfo = Omit<DeviceInfo, 'runtime'>;

/**
 * Result of a secure IPC call. Electron's `ipcRenderer.invoke` keeps only the
 * message of a rejected Error, so the main process resolves this envelope and
 * the renderer turns failures back into `SecureError` with the same code.
 */
export type SecureResult<T> =
  { ok: true; value: T } | { ok: false; code: SecureErrorCode; message: string };

/**
 * Secure API served by the main process (Node crypto + safeStorage). Every
 * argument is re-validated in main: the renderer is not trusted.
 */
export interface ElectronSecureApi {
  getCapabilities(): Promise<SecureResult<Capabilities>>;
  createSigningKey(alias: string, requireBiometry: boolean): Promise<SecureResult<SigningKey>>;
  getPublicKey(alias: string): Promise<SecureResult<string | null>>;
  sign(alias: string, payload: string, prompt: string | null): Promise<SecureResult<string>>;
  deleteKey(alias: string): Promise<SecureResult<boolean>>;
  vaultSet(key: string, value: string, requireBiometry: boolean): Promise<SecureResult<null>>;
  vaultGet(key: string, prompt: string | null): Promise<SecureResult<string | null>>;
  vaultDelete(key: string): Promise<SecureResult<boolean>>;
}

export interface ElectronBridgeApi {
  getDeviceInfo(): Promise<ElectronDeviceInfo>;
  sha256(input: string): Promise<string>;
  /** Absent in preloads built before the secure module; calls then reject `unsupported`. */
  secure?: ElectronSecureApi;
}

declare global {
  interface Window {
    udsElectron?: ElectronBridgeApi;
  }
}
