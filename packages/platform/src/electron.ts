import type { ElectronBridgeApi } from './electron-contract';
import { timed } from './timing';
import type { PlatformBridge } from './types';

/** Renderer-side bridge: every call crosses IPC to the Node main process. */
export function createElectronBridge(api: ElectronBridgeApi): PlatformBridge {
  return {
    runtime: 'electron',
    async getDeviceInfo() {
      return { runtime: 'electron', ...(await api.getDeviceInfo()) };
    },
    sha256: (input) => timed('Node crypto (Electron IPC)', () => api.sha256(input)),
    haptic: () => Promise.resolve(false),
  };
}
