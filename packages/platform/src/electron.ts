import { SecureError, verify, type SecureApi } from '@universal-ds/native-secure/portable';
import type { ElectronBridgeApi, ElectronSecureApi, SecureResult } from './electron-contract';
import { secureCall, type SecureName } from './secure-common';
import { timed } from './timing';
import type { PlatformBridge } from './types';

/**
 * Renderer side of the secure API: each call crosses IPC to the main process,
 * which holds the keys. `verify` stays local and pure.
 *
 * @param api - The preload's secure API, or undefined when it is not exposed.
 */
export function createElectronSecure(api: ElectronSecureApi | undefined): SecureApi {
  function call<T>(
    name: SecureName | null,
    run: (secure: ElectronSecureApi) => Promise<SecureResult<T>>,
  ): Promise<T> {
    return secureCall(name, async () => {
      if (!api) throw new SecureError('unsupported', 'This Electron preload has no secure API.');
      const result = await run(api);
      if (result.ok) return result.value;
      throw new SecureError(result.code, result.message);
    });
  }

  return {
    getCapabilities: () => call(null, (s) => s.getCapabilities()),
    createSigningKey: (alias, opts) =>
      call(['alias', alias], (s) => s.createSigningKey(alias, opts?.requireBiometry ?? false)),
    getPublicKey: (alias) => call(['alias', alias], (s) => s.getPublicKey(alias)),
    sign: (alias, payload, opts) =>
      call(['alias', alias], (s) => s.sign(alias, payload, opts?.prompt ?? null)),
    deleteKey: (alias) => call(['alias', alias], (s) => s.deleteKey(alias)),
    vault: {
      set: async (key, value, opts) => {
        await call(['key', key], (s) => s.vaultSet(key, value, opts?.requireBiometry ?? false));
      },
      get: (key, opts) => call(['key', key], (s) => s.vaultGet(key, opts?.prompt ?? null)),
      delete: (key) => call(['key', key], (s) => s.vaultDelete(key)),
    },
    verify,
  };
}

/** Renderer-side bridge: every call crosses IPC to the Node main process. */
export function createElectronBridge(api: ElectronBridgeApi): PlatformBridge {
  return {
    runtime: 'electron',
    async getDeviceInfo() {
      return { runtime: 'electron', ...(await api.getDeviceInfo()) };
    },
    sha256: (input) => timed('Node crypto (Electron IPC)', () => api.sha256(input)),
    haptic: () => Promise.resolve(false),
    secure: createElectronSecure(api.secure),
  };
}
