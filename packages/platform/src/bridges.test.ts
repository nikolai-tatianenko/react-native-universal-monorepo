import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElectronBridge } from './electron';
import { detectBridge } from './index';
import { SHA256_VECTORS } from './sha256';
import { createTauriBridge } from './tauri';
import { createWebBridge, describeUserAgent } from './web';

const [, [abc, abcHash]] = SHA256_VECTORS as [unknown, [string, string]];

describe('web bridge', () => {
  it('hashes with WebCrypto and matches the reference vectors', async () => {
    const bridge = createWebBridge();
    for (const [input, expected] of SHA256_VECTORS) {
      const result = await bridge.sha256(input);
      expect(result.hash).toBe(expected);
      expect(result.implementation).toMatch(/WebCrypto/);
    }
  });

  it.each([
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605 Version/18.0 Safari/605',
      'macOS',
    ],
    ['Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/141.0 Mobile', 'Android'],
    ['Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0', 'Linux'],
  ])('describes %s', (ua, os) => {
    expect(describeUserAgent(ua).os).toBe(os);
  });
});

describe('electron bridge', () => {
  it('delegates to the preload API', async () => {
    const api = {
      getDeviceInfo: vi.fn().mockResolvedValue({
        os: 'Linux',
        osVersion: '6.1',
        model: 'x64',
        engine: 'Electron 39',
      }),
      sha256: vi.fn().mockResolvedValue(abcHash),
    };
    const bridge = createElectronBridge(api);
    expect(await bridge.getDeviceInfo()).toMatchObject({
      runtime: 'electron',
      engine: 'Electron 39',
    });
    expect(await bridge.sha256(abc)).toMatchObject({
      hash: abcHash,
      implementation: 'Node crypto (Electron IPC)',
    });
    expect(api.sha256).toHaveBeenCalledWith(abc);
  });
});

describe('tauri bridge', () => {
  it('invokes Rust commands', async () => {
    const invoke = vi.fn((command: string) =>
      Promise.resolve(
        command === 'sha256'
          ? abcHash
          : { os: 'macOS', osVersion: '15', model: 'arm64', engine: 'Tauri 2' },
      ),
    );
    const bridge = createTauriBridge({ invoke: invoke as never });
    expect((await bridge.sha256(abc)).hash).toBe(abcHash);
    expect(invoke).toHaveBeenCalledWith('sha256', { input: abc });
    expect(await bridge.getDeviceInfo()).toMatchObject({ runtime: 'tauri', engine: 'Tauri 2' });
  });
});

describe('detectBridge', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('falls back to the web bridge without a host', () => {
    expect(detectBridge().runtime).toBe('web');
  });

  it('prefers Tauri, then Electron', () => {
    vi.stubGlobal('window', { udsElectron: {} });
    expect(detectBridge().runtime).toBe('electron');
    vi.stubGlobal('window', { udsElectron: {}, __TAURI_INTERNALS__: { invoke: vi.fn() } });
    expect(detectBridge().runtime).toBe('tauri');
  });
});
