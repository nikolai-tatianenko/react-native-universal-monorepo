# @universal-ds/native-secure — contract

Device-bound signing keys and a biometric-protected vault, with **one API on
every runtime** (iOS, Android, web, Electron, Tauri). This document is
normative: every implementation must match it byte for byte, and the shared
vectors in [`test/vectors.json`](test/vectors.json) are the executable part of
it.

The TypeScript source of truth is [`src/types.ts`](src/types.ts).

## 1. Cryptography

| Item           | Value                                                                                 |
| -------------- | ------------------------------------------------------------------------------------- |
| Algorithm      | ECDSA over NIST P-256 (secp256r1, prime256v1) with SHA-256                            |
| Signed message | the **UTF-8 bytes** of the payload string, hashed once with SHA-256                   |
| Public key     | X9.62 **uncompressed** point, 65 bytes: `0x04 ‖ X(32) ‖ Y(32)`                        |
| Signature      | IEEE P1363 raw `r ‖ s`, 64 bytes, each half left-padded with zeros to 32 bytes        |
| Text encoding  | **base64url without padding** (RFC 4648 §5) for both public keys and signatures       |
| S value        | not normalized: high-S and low-S signatures are both valid (no platform normalizes S) |

Consequences that every implementation must respect:

- The payload is **not** normalized (no NFC/NFD). `"é"` (U+00E9) and `"é"`
  (U+0065 U+0301) are different payloads with different signatures.
- A public key is always 87 base64url characters, a signature always 86.
- Apple (`SecKeyCreateSignature` with `.ecdsaSignatureMessageX962SHA256`) and
  Android (`Signature("SHA256withECDSA")`) emit **DER** `ECDSA-Sig-Value`
  (CryptoKit emits raw `r ‖ s`; the iOS module sends its `derRepresentation`
  so both natives share one wire format).
  It must be converted to raw `r ‖ s` (`derToP1363` in
  [`src/encoding.ts`](src/encoding.ts); see §6 for where).
- Android `PublicKey.getEncoded()` and WebCrypto `exportKey('spki')` return a
  91-byte SubjectPublicKeyInfo; the contract value is its last 65 bytes
  (`toRawP256PublicKey`). Apple `SecKeyCopyExternalRepresentation` and
  WebCrypto `exportKey('raw')` already return the 65-byte point.
- Decoders of contract values are **strict**: padding (`=`), the standard
  alphabet (`+`, `/`), whitespace and non-canonical trailing bits are invalid.

## 2. API

All methods are asynchronous and return Promises, on every runtime.

```ts
getCapabilities(): Promise<{
  platform: string;          // 'ios' | 'android' | 'web' | 'electron' | 'tauri' | …
  hardwareBacked: boolean;   // see §4
  biometry: 'faceId' | 'touchId' | 'opticId' | 'fingerprint' | 'face' | 'none';
}>

createSigningKey(alias: string, opts?: { requireBiometry?: boolean })
  : Promise<{ alias: string; publicKey: string; hardwareBacked: boolean }>
getPublicKey(alias: string): Promise<string | null>
sign(alias: string, payload: string, opts?: { prompt?: string }): Promise<string>
deleteKey(alias: string): Promise<boolean>

vault.set(key: string, value: string, opts?: { requireBiometry?: boolean }): Promise<void>
vault.get(key: string, opts?: { prompt?: string }): Promise<string | null>
vault.delete(key: string): Promise<boolean>

verify(publicKey: string, payload: string, signature: string): Promise<boolean>
```

Semantics:

| Call               | Behaviour                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getCapabilities`  | Never prompts. `biometry` is the enrolled sensor usable right now, otherwise `'none'`.                                                                                                                                       |
| `createSigningKey` | Generates a new key inside the platform store. Rejects `key_exists` if `alias` exists (never overwrites silently).                                                                                                           |
|                    | `requireBiometry: true` binds every later `sign` to a biometric check; rejects `biometry_unavailable` if none is enrolled, `biometry_lockout` if locked out. This check runs before the `key_exists` check on every runtime. |
| `getPublicKey`     | Resolves `null` (not an error) when `alias` does not exist. Never prompts.                                                                                                                                                   |
| `sign`             | Rejects `not_found` when `alias` does not exist. `prompt` is the reason shown in the biometric sheet, if one is needed.                                                                                                      |
| `deleteKey`        | Resolves `true` if a key was deleted, `false` if there was none. Never prompts.                                                                                                                                              |
| `vault.set`        | Stores or replaces the value. `requireBiometry: true` makes every later `get` prompt.                                                                                                                                        |
| `vault.get`        | Resolves `null` when `key` is not stored.                                                                                                                                                                                    |
| `vault.delete`     | Resolves `true` if a value was deleted, `false` if there was none.                                                                                                                                                           |
| `verify`           | Pure; needs no key store. Resolves `false` for wrong **or malformed** input (bad base64url, wrong lengths, point not on the curve). Never rejects.                                                                           |

Names: key aliases and vault keys are 1–128 characters of `[A-Za-z0-9._-]`.
Key aliases and vault keys live in separate namespaces. A name outside that
set is a programmer error: the call **rejects with a `TypeError`** (not a
`SecureError`) before reaching native code (`assertName` in `src/types.ts`).

Private keys are never exported, logged or returned by any call. Vault values
are UTF-8 strings meant for small secrets (tokens, passwords); keep them under
2 KB.

## 3. Errors

Every failure other than a bad name rejects with `SecureError`
(`name === 'SecureError'`, `code` below, platform error kept as `cause`).

| `code`                 | Meaning                                                                | Typical sources                                                                                                                                                                                                   |
| ---------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `not_found`            | `sign` on a missing alias                                              | `errSecItemNotFound` (-25300); Keystore entry `null`                                                                                                                                                              |
| `user_canceled`        | user dismissed the prompt or chose the fallback / system canceled it   | `LAError.userCancel`, `.appCancel`, `.systemCancel`, `.userFallback`, `errSecUserCanceled` (-128); `BiometricPrompt.ERROR_USER_CANCELED`, `ERROR_NEGATIVE_BUTTON`, `ERROR_CANCELED`                               |
| `biometry_unavailable` | no biometric hardware, nothing enrolled, or the enrolled set changed   | `LAError.biometryNotAvailable`, `.biometryNotEnrolled`, `.passcodeNotSet`; `BIOMETRIC_ERROR_NO_HARDWARE`, `BIOMETRIC_ERROR_NONE_ENROLLED`, `BIOMETRIC_ERROR_HW_UNAVAILABLE`, `KeyPermanentlyInvalidatedException` |
| `biometry_lockout`     | too many failed attempts                                               | `LAError.biometryLockout`; `ERROR_LOCKOUT`, `ERROR_LOCKOUT_PERMANENT`                                                                                                                                             |
| `auth_failed`          | authentication ran and did not succeed                                 | `LAError.authenticationFailed`, `errSecAuthFailed` (-25293); `UserNotAuthenticatedException`, `ERROR_TIMEOUT`                                                                                                     |
| `key_exists`           | `createSigningKey` with an existing alias                              | `errSecDuplicateItem` (-25299); `containsAlias` true                                                                                                                                                              |
| `unsupported`          | the runtime cannot do this at all (module not linked, no WebCrypto, …) | `requireOptionalNativeModule` returned null; `errSecUnimplemented`                                                                                                                                                |
| `internal`             | anything else, including malformed output from native code             | every unmapped status                                                                                                                                                                                             |

A key invalidated by a biometric enrolment change
(`KeyPermanentlyInvalidatedException`, or an iOS key created with
`.biometryCurrentSet` after enrolment changed) reports `biometry_unavailable`;
the app should `deleteKey` and enrol a new key.

## 4. Honesty rules

`hardwareBacked` is `true` **only** when the private key provably lives in
secure hardware:

- iOS / iPadOS / macOS Catalyst: the key was generated inside the Secure
  Enclave (CryptoKit `SecureEnclave.P256.Signing.PrivateKey`, equivalent to
  `SecKeyCreateRandomKey` with `kSecAttrTokenIDSecureEnclave`) and that succeeded.
- Android: `KeyInfo.securityLevel` is `SECURITY_LEVEL_STRONGBOX` or
  `SECURITY_LEVEL_TRUSTED_ENVIRONMENT` (API 31+), or `KeyInfo.isInsideSecureHardware`
  on older APIs.
- Everything else reports `false`.

Fallbacks are allowed but must be reported, never hidden:

- **iOS Simulator** has no Secure Enclave: create a software P-256 key stored
  in the Keychain (`kSecAttrAccessibleWhenUnlockedThisDeviceOnly`) and report
  `hardwareBacked: false`.
- Android without StrongBox: retry in the TEE (`setIsStrongBoxBacked(false)`)
  and report what `KeyInfo` says.
- Web, Electron and Tauri always report `hardwareBacked: false`, even when the
  OS keychain is involved: we cannot prove where the key material lives.
- `getCapabilities().hardwareBacked` describes what `createSigningKey` would
  do now; each `SigningKey.hardwareBacked` describes that exact key.
- A runtime without biometry never pretends: `requireBiometry: true` rejects
  `biometry_unavailable` rather than silently storing an unprotected item.

## 5. Per-platform implementation

| Runtime  | Key generation and signing                                                                                                                                                                                    | Vault                                                                                                              | Biometry                                                                                      | `hardwareBacked`                         |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------- |
| iOS      | Secure Enclave P-256 (CryptoKit `SecureEnclave.P256`, its opaque `dataRepresentation` kept in the Keychain), access control `.privateKeyUsage` (+ `.biometryCurrentSet`); simulator: software key in Keychain | Keychain generic password, `kSecAttrAccessibleWhenUnlockedThisDeviceOnly` (+ `.biometryCurrentSet` access control) | LocalAuthentication (`LAContext`, `localizedReason` = `prompt`)                               | true (Secure Enclave), false (simulator) |
| Android  | Android Keystore `KeyPairGenerator("EC")`, `secp256r1`, `PURPOSE_SIGN`, `DIGEST_SHA256`; StrongBox when available, else TEE; `setUserAuthenticationRequired` for biometry                                     | AES-256-GCM key in Android Keystore encrypting values in SharedPreferences                                         | `BiometricPrompt` with a `CryptoObject` (`BIOMETRIC_STRONG`)                                  | per `KeyInfo`                            |
| Web      | WebCrypto `generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, extractable: false)`; `CryptoKey` persisted in IndexedDB                                                                                       | AES-GCM non-extractable key in IndexedDB encrypting values in IndexedDB                                            | none (`'none'`); `requireBiometry` rejects `biometry_unavailable`                             | false                                    |
| Electron | main process: Node `crypto` P-256 (`dsaEncoding: 'ieee-p1363'`), private key PEM encrypted with `safeStorage`, exposed over IPC (`uds:secure:*` channels)                                                     | `safeStorage` encrypted blobs in `userData`                                                                        | none unless the OS bridge adds it; otherwise `requireBiometry` rejects `biometry_unavailable` | false                                    |
| Tauri    | Rust `p256` crate (`SigningKey`, `ecdsa::Signature::to_bytes()` is already r‖s), Tauri commands in `lib.rs`                                                                                                   | encrypted file in the app data dir                                                                                 | none; `requireBiometry` rejects `biometry_unavailable`                                        | false                                    |

Apps never call these directly: they go through the per-runtime bridge in
`@universal-ds/platform`, like the existing device and crypto bridges
(`getPlatform().secure`).

Web, Electron and Tauri bridges import `@universal-ds/native-secure/portable`
(types, errors, encodings, `verify`) so their bundles never load
`expo-modules-core`; the Electron main process imports only
`@universal-ds/native-secure/types`. Over Electron IPC a rejected Error loses
its `code`, so `uds:secure:*` handlers resolve an envelope
(`{ ok: true, value } | { ok: false, code, message }`) that the renderer turns
back into `SecureError`. Tauri commands reject with `{ code, message }`.

## 6. Native wire protocol (iOS / Android)

The Expo Module is registered as `UdsSecureModule` (Swift) and
`dev.universalds.secure.UdsSecureModule` (Kotlin) in
[`expo-module.config.json`](expo-module.config.json), and is named
`UdsSecure` in JS. Natives return what their platform APIs produce; the
TypeScript facade [`src/index.ts`](src/index.ts) converts to the contract
formats in one tested place:

| Native function                                  | Returns                                                                                             |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `getCapabilities()`                              | `{ platform, hardwareBacked, biometry }` (unknown biometry strings become `'none'`)                 |
| `createSigningKey(alias, requireBiometry: Bool)` | `{ publicKey, hardwareBacked }`, `publicKey` = standard base64 of the 65-byte point or 91-byte SPKI |
| `getPublicKey(alias)`                            | same encoding, or `null`                                                                            |
| `sign(alias, payload, prompt: String?)`          | standard base64 of the **DER** signature                                                            |
| `deleteKey(alias)`                               | `Bool`                                                                                              |
| `vaultSet(key, value, requireBiometry: Bool)`    | nothing                                                                                             |
| `vaultGet(key, prompt: String?)`                 | `String?`                                                                                           |
| `vaultDelete(key)`                               | `Bool`                                                                                              |

Errors: reject with a code equal to a §3 code (iOS sends the bare code,
Android `ERR_SECURE_<CODE>`). `not_found`, `ERR_NOT_FOUND`
and `ERR_SECURE_NOT_FOUND` are all accepted (case-insensitive), so Swift
`Exception` subclasses and Kotlin `CodedException("ERR_SECURE_NOT_FOUND", …)`
both work. Unknown codes map to `internal`. Native code signs the UTF-8 bytes
of `payload` (`payload.data(using: .utf8)`, `payload.toByteArray(Charsets.UTF_8)`).

Electron and Tauri produce contract formats directly (Node's
`dsaEncoding: 'ieee-p1363'`, Rust's `Signature::to_bytes()`), and still use
`derToP1363` / `toRawP256PublicKey` from `src/encoding.ts` if their APIs hand
back DER or SPKI.

## 7. Verify: one pure implementation

`verify` is implemented once, in [`src/verify.ts`](src/verify.ts), with
[`@noble/curves`](https://github.com/paulmillr/noble-curves) (`p256`) and
`@noble/hashes` (`sha256`), and is the same code on every runtime.

Why not `crypto.subtle`: it exists in Node 22, browsers, Electron and Tauri
webviews, but **Hermes (React Native) ships no WebCrypto** — there is no
`crypto.subtle` on iOS/Android. Using WebCrypto on the web and something else
on mobile would mean two verifiers that can disagree on edge cases (high-S,
malformed lengths). One audited, dependency-free, pure-JS verifier gives
identical results everywhere. It needs only `BigInt` and `TextEncoder`, both
available in Hermes on React Native 0.74+.

Version note: `@noble/curves` 1.9.x is used because it shares the
`@noble/hashes@1.8.0` already in the lockfile; 2.x would pull a second
`@noble/hashes` and re-resolve unrelated packages. Imports use the `.js`
subpaths (`@noble/curves/nist.js`, `@noble/hashes/sha2.js`), which work in
both majors. The call is `p256.verify(sig, sha256(utf8(payload)), point,
{ prehash: false, lowS: false })`.

Platforms may additionally verify natively in their own tests (Security.framework,
`java.security.Signature`, Node `crypto.verify`, Rust `p256::ecdsa::VerifyingKey`),
but the result must match.

## 8. Shared test vectors

[`test/vectors.json`](test/vectors.json) is generated by
[`scripts/gen-vectors.mjs`](scripts/gen-vectors.mjs) (`pnpm gen-vectors`) with
Node's OpenSSL, an implementation independent of every runtime under test, and
self-checks every entry before writing. Shape:

```json
{
  "description": "…",
  "vectors": [{ "name": "…", "publicKey": "…", "payload": "…", "signature": "…", "valid": true }]
}
```

It contains valid vectors (ASCII, empty payload, non-ASCII UTF-8 with emoji,
high-S, `r` with a leading zero byte, a second key) and invalid ones (tampered
payload, tampered signature, wrong public key, 63- and 65-byte signatures, a
DER signature, an all-zero signature, a truncated public key, a padded
standard-base64 signature, an NFD-normalized payload).

Requirements for every implementation (TS, Swift, Kotlin, Rust, Electron):

1. Its tests verify **every** vector and get exactly `valid`.
2. Its tests run a `createSigningKey` → `sign` → `verify` round-trip with its
   own keys, including the empty and non-ASCII payloads, and check that the
   signature also verifies with `src/verify.ts` semantics (64-byte r‖s,
   base64url, no padding).
3. Regenerating the vectors is allowed; editing them by hand is not.
