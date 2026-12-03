/**
 * Runtime-neutral part of @universal-ds/native-secure: types, errors,
 * encodings and the pure verifier, without the Expo native module import.
 * Web, Electron and Tauri bridges import this entry so their bundles never
 * pull in `expo-modules-core`.
 */
export * from './types';
export * from './encoding';
export { verify, verifySync } from './verify';
