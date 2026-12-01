import { describe, expect, it } from 'vitest';
import { SHA256_VECTORS } from '@universal-ds/platform';
import { deviceInfo, sha256 } from './capabilities';

describe('main-process capabilities', () => {
  it.each(SHA256_VECTORS)('sha256(%j) matches the shared vectors', (input, expected) => {
    expect(sha256(input)).toBe(expected);
  });

  it('rejects non-string IPC payloads', () => {
    expect(() => sha256({ input: 'x' })).toThrow(TypeError);
  });

  it('describes the host', () => {
    const info = deviceInfo({ ...process.versions, electron: '45.3.4', chrome: '142.0' });
    expect(info.engine).toMatch(/^Electron 45\.3\.4 · Chromium 142\.0 · Node /);
    expect(info.os).toMatch(/macOS|Windows|Linux/);
  });
});
