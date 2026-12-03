import type { SecureApi } from '@universal-ds/native-secure/portable';

export type Runtime = 'ios' | 'android' | 'web' | 'electron' | 'tauri';

export interface DeviceInfo {
  runtime: Runtime;
  /** Operating system name, e.g. "iOS", "Android", "macOS", "Linux". */
  os: string;
  osVersion: string;
  /** Device model or user agent summary. */
  model: string;
  /** Host engine, e.g. "React Native 0.88 · Hermes", "Electron 39", "Tauri 2". */
  engine: string;
}

export interface HashResult {
  hash: string;
  /** Which implementation produced it, e.g. "C++ TurboModule", "Rust (Tauri)". */
  implementation: string;
  durationMs: number;
}

export type HapticStyle = 'light' | 'medium' | 'heavy';

/** The capability surface every runtime implements. */
export interface PlatformBridge {
  readonly runtime: Runtime;
  getDeviceInfo(): Promise<DeviceInfo>;
  /** SHA-256 of the UTF-8 encoding of `input`, as lowercase hex. */
  sha256(input: string): Promise<HashResult>;
  /** Fire a haptic/vibration. Resolves false when the device has no support. */
  haptic(style: HapticStyle): Promise<boolean>;
  /**
   * Device-bound ECDSA P-256 signing keys and a small-secret vault, following
   * the @universal-ds/native-secure contract (CONTRACT.md) on every runtime.
   */
  readonly secure: SecureApi;
}

export type {
  Biometry,
  Capabilities as SecureCapabilities,
  CreateKeyOptions,
  PromptOptions,
  SecureApi,
  SecureErrorCode,
  SecureVault,
  SigningKey,
  VaultSetOptions,
} from '@universal-ds/native-secure/portable';
