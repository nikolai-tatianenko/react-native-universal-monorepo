/**
 * Capabilities served by the main (Node) process. Pure functions so they are
 * unit-tested without launching Electron.
 */
import { createHash } from 'node:crypto';
import { arch, release, type } from 'node:os';
import type { ElectronDeviceInfo } from '@universal-ds/platform/electron';

const OS_NAMES: Record<string, string> = {
  Darwin: 'macOS',
  Windows_NT: 'Windows',
  Linux: 'Linux',
};

export function deviceInfo(
  versions: NodeJS.ProcessVersions = process.versions,
): ElectronDeviceInfo {
  const osType = type();
  return {
    os: OS_NAMES[osType] ?? osType,
    osVersion: release(),
    model: arch(),
    engine: `Electron ${versions.electron} · Chromium ${versions.chrome} · Node ${versions.node}`,
  };
}

export function sha256(input: unknown): string {
  if (typeof input !== 'string') throw new TypeError('sha256 expects a string');
  if (input.length > 10_000_000) throw new RangeError('input too large');
  return createHash('sha256').update(input, 'utf8').digest('hex');
}
