import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SHA256_VECTORS } from './sha256';

const native = vi.hoisted(() => ({
  sha256: vi.fn<(input: string) => string | null>(),
  getDeviceInfo: vi.fn<() => { os: string; osVersion: string; model: string } | null>(),
  impact: vi.fn<(style: string) => Promise<boolean>>(),
  secure: { getCapabilities: () => Promise.resolve({ platform: 'ios' }) },
}));

vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    Version: '18.0',
    constants: { reactNativeVersion: { major: 0, minor: 88 } },
  },
}));
vi.mock('@universal-ds/native-crypto', () => ({ sha256: native.sha256 }));
vi.mock('@universal-ds/native-secure', () => ({ secure: native.secure }));
vi.mock('@universal-ds/native-device', () => ({
  getDeviceInfo: native.getDeviceInfo,
  impact: native.impact,
}));

async function load() {
  vi.resetModules();
  return import('./index.native');
}

describe('native bridge', () => {
  beforeEach(() => {
    native.sha256.mockReset();
    native.getDeviceInfo.mockReset();
    native.impact.mockReset();
  });

  it('uses the C++ TurboModule when linked', async () => {
    native.sha256.mockReturnValue('cafe');
    const { getPlatform } = await load();
    const result = await getPlatform().sha256('abc');
    expect(result).toMatchObject({ hash: 'cafe', implementation: 'C++ TurboModule (JSI, sync)' });
  });

  it('falls back to TypeScript when the TurboModule is missing (Expo Go)', async () => {
    native.sha256.mockReturnValue(null);
    const { getPlatform } = await load();
    const [input, expected] = SHA256_VECTORS[1]!;
    expect(await getPlatform().sha256(input)).toMatchObject({
      hash: expected,
      implementation: 'TypeScript fallback',
    });
  });

  it('merges native device info with the JS engine', async () => {
    native.getDeviceInfo.mockReturnValue({ os: 'iOS', osVersion: '18.0', model: 'iPhone17,1' });
    const { getPlatform } = await load();
    expect(await getPlatform().getDeviceInfo()).toEqual({
      runtime: 'ios',
      os: 'iOS',
      osVersion: '18.0',
      model: 'iPhone17,1',
      engine: 'React Native 0.88 · JSC',
    });
  });

  it('degrades gracefully without the Expo module', async () => {
    native.getDeviceInfo.mockReturnValue(null);
    native.impact.mockResolvedValue(false);
    const { getPlatform } = await load();
    expect(await getPlatform().getDeviceInfo()).toMatchObject({
      os: 'iOS',
      model: 'Unknown device',
    });
    expect(await getPlatform().haptic('heavy')).toBe(false);
    expect(native.impact).toHaveBeenCalledWith('heavy');
  });

  it('exposes the Secure Enclave / Keystore facade from @universal-ds/native-secure', async () => {
    const { getPlatform } = await load();
    expect(getPlatform().secure).toBe(native.secure);
  });
});
