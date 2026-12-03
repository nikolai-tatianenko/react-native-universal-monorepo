# universal-ds: universal design system monorepo

One set of **design tokens**, one **component library** and one **capability API** for **iOS, Android,
web (Vite · Next.js · Rsbuild), Electron, Tauri and browser extensions**. Built as an **Nx**
monorepo with Tailwind CSS v4 on the web, NativeWind v5 on React Native, and native modules written
in C++, Swift, Kotlin and Rust.

![The same home page on an iPhone, an Android phone, a browser, a browser extension and an Electron window, scrolling together; each one lights its own runtime and names the native code that computed the SHA-256](docs/screenshots/every-device.gif)

One React Native screen on an iPhone, an Android phone, the browser, a browser extension and
Electron, captured from the real builds. Each lights its own runtime chip, and one `sha256()` call
is answered by C++ over JSI on the phones, WebCrypto in the browser and the extension, Node over IPC
in Electron (and Rust in Tauri): the same hash everywhere.

**Live demos:**

- Web app (the shared showcase screen, built by Vite):
  <https://nikolai-tatianenko.github.io/react-native-universal-monorepo/>
- Storybook (every component, light and dark, plus the Canvas board):
  <https://nikolai-tatianenko.github.io/react-native-universal-monorepo/storybook/>

![The home page in the browser, dark theme](docs/screenshots/home-dark.png)

```tsx
// One component tree, rendered natively on iOS/Android and as DOM everywhere else.
<Card>
  <CardHeader>
    <CardTitle>Sign in</CardTitle>
    <CardDescription>Use your work email to continue.</CardDescription>
  </CardHeader>
  <CardFooter>
    <Button variant="outline">Cancel</Button>
    <Button className="flex-1">Continue</Button>
  </CardFooter>
</Card>
```

## What's inside

| Area                | What it does                                                                                                            | Proof                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Tokens**          | W3C DTCG JSON → Style Dictionary v5 → Tailwind v4 `@theme`, light/dark CSS variables (web + native), typed JS           | WCAG AA contrast test on every semantic pair                    |
| **Styling**         | Tailwind v4 (web) and NativeWind v5 / react-native-css (native) from one theme; the same `className` everywhere         | Contract tests compile both entries; E2E checks computed colors |
| **UI kit**          | 19 accessible components on React Native primitives with `tailwind-variants` (incl. Toast, Dialog, Tabs, Select)        | 74 Vitest tests through react-native-web                        |
| **Storybook**       | react-native-web + Vite, a11y and theme addons, plus a custom **Canvas board** addon                                    | E2E on the board                                                |
| **Platform bridge** | `getDeviceInfo`, `sha256`, `haptic`: C++ TurboModule, Expo Module (Swift/Kotlin), Electron IPC, Tauri (Rust), WebCrypto | Same known-answer vectors in TS, C++, Rust, Node, WebCrypto     |
| **Secure keys**     | Device-bound P-256 signing keys and a vault: Secure Enclave, Android Keystore, WebCrypto, Electron, Tauri               | Shared vectors in TS, Swift, Kotlin, Rust and Node              |
| **Apps**            | Vite, Next.js (App Router + SSR), Rsbuild, Expo (iOS/Android/web), Electron, Tauri v2, WXT extension                    | Builds + Playwright E2E, Maestro on Android + iOS               |
| **Quality**         | Strict TS, type-aware ESLint, Prettier, module boundaries, git hooks, **QualityGate** PASS/BLOCK                        | `pnpm gate`                                                     |
| **Caching**         | Nx local cache; optional remote cache (Nx Cloud or the bundled self-hosted server)                                      | Verified 12/12 remote hits                                      |

## Architecture

```mermaid
flowchart TD
  T["@universal-ds/tokens<br/>DTCG → Style Dictionary"] --> C["@universal-ds/tailwind-config<br/>web.css · native.css"]
  T --> U
  C --> U["@universal-ds/ui<br/>RN primitives + tailwind-variants"]
  U --> A["@universal-ds/app<br/>shared screens"]
  P["@universal-ds/platform<br/>one capability API"] --> A
  NC["@universal-ds/native-crypto<br/>C++ TurboModule"] --> P
  ND["@universal-ds/native-device<br/>Expo Module · Swift/Kotlin"] --> P
  NS["@universal-ds/native-secure<br/>Secure Enclave · Keystore"] --> P
  A --> W["Vite · Next.js · Rsbuild"]
  A --> M["Expo: iOS · Android · web"]
  A --> D["Electron · Tauri"]
  A --> X["WXT extension"]
  U --> SB["Storybook + Canvas board"]
```

```
apps/                                  Grouped by where they run; `pnpm check:<group>` checks one group
  web/vite/  web/next/  web/rsbuild/   Web targets (react-native-web)
  web/storybook/                       Component catalog
  mobile/expo/                         Expo SDK 58, New Architecture, expo-router, NativeWind v5
  desktop/electron/                    electron-vite, sandboxed preload bridge
  desktop/tauri/                       Tauri v2, Rust commands
  browser/extension/                   WXT, Manifest V3 popup
  e2e/                                 Playwright against production builds of every group
packages/
  tokens/  tailwind-config/  ui/  app/  platform/
  native/crypto/                       C++ TurboModule (codegen spec, shared C++ core)
  native/device/                       Expo Module (Swift + Kotlin) + native gradient view
  native/secure/                       Device-bound signing keys + vault (Swift, Kotlin; web/desktop in platform)
  storybook-addon-canvas/              Storybook "Canvas board" addon
tools/
  dashboard/                           Terminal dashboard (`pnpm dash`): run and build every app
  workspace-tools/                     Nx plugin: component generator
  nx-cache-server/                     Self-hosted Nx remote cache
```

Module boundaries are enforced by Nx tags: `type:app → feature → ui / platform → native / tokens`.
See [`eslint.config.mjs`](./eslint.config.mjs).

## Highlights

### One capability API, five native implementations

`getPlatform().sha256(text)` answers from whatever the host offers, and the UI shows which one did:

| Host                          | Implementation                                                        |
| ----------------------------- | --------------------------------------------------------------------- |
| iOS / Android                 | **Pure C++ TurboModule** (one implementation for both, sync over JSI) |
| Tauri                         | Rust `#[tauri::command]`                                              |
| Electron                      | Node `crypto` over a typed, sandboxed IPC bridge                      |
| Browser / Next.js / extension | WebCrypto                                                             |
| Expo Go / tests               | TypeScript fallback                                                   |

![Tauri desktop app: the hash computed by the Rust command](docs/screenshots/tauri-desktop.png)

### Device-bound signing keys and a secure vault

`@universal-ds/native-secure` ([contract](packages/native/secure/CONTRACT.md)) gives every runtime
the same async API: `createSigningKey`, `sign`, `verify`, `getPublicKey`, `deleteKey`,
`vault.set/get/delete` and `getCapabilities`. Keys are ECDSA P-256 (SHA-256 over the UTF-8
payload); public keys and signatures are base64url (65-byte X9.62 point, 64-byte `r‖s`), and
failures reject with a `SecureError` whose `code` is one of eight contract codes.

| Host           | Keys                                                  | Vault                            | `hardwareBacked`             |
| -------------- | ----------------------------------------------------- | -------------------------------- | ---------------------------- |
| iOS            | Secure Enclave (CryptoKit), software key in Simulator | Keychain, optional Face/Touch ID | true on device, false in Sim |
| Android        | Keystore, StrongBox when present, else TEE            | AES-GCM Keystore key + prefs     | per `KeyInfo`                |
| Web            | Non-extractable WebCrypto key in IndexedDB            | AES-GCM in IndexedDB             | false                        |
| Electron/Tauri | Node `crypto` + `safeStorage` / Rust `p256`           | Encrypted files in app data      | false                        |

`hardwareBacked` is only true when the key provably lives in secure hardware. One set of vectors
(`test/vectors.json`) is checked by the TS, Swift, Kotlin, Rust and Node tests; the Device Lab's
**Secure vault** card creates a key, signs and verifies on whatever device shows it (Playwright on
Vite, Maestro flow `secure-vault.yaml` on mobile).

### Storybook Canvas board

A custom addon (`packages/storybook-addon-canvas`) that renders **every story at once** on a
pannable, zoomable board:

- light and dark side by side
- phone, tablet and desktop widths
- filter, fit and keyboard zoom
- click through to any story

![Canvas board: every component in light and dark](docs/screenshots/canvas-board.png)

### Server-rendered react-native-web

Next.js streams react-native-web's styles into the SSR HTML, so the page is fully styled before
hydration (tested with JavaScript disabled).

![Next.js with JavaScript disabled](docs/screenshots/next-ssr.png)

## Getting started

Requirements: Node 22+ and pnpm 10 (`corepack enable`). The desktop and native apps also need
their own toolchains:

- Rust and WebKitGTK for Tauri
- Xcode or the Android SDK for `expo run:*`

```bash
pnpm install
```

```bash
pnpm dash                              # every app on one screen: run, build, logs (mouse or keys)
```

```bash
pnpm storybook                         # http://localhost:6006
```

```bash
pnpm exec nx run web-vite:dev          # or web-next, web-rsbuild
```

```bash
pnpm exec nx run mobile:start          # Expo dev server
```

```bash
pnpm exec nx run desktop-electron:dev
```

```bash
pnpm --filter @universal-ds/desktop-tauri app:dev   # tauri dev (Rust + Vite)
```

```bash
pnpm exec nx run extension:dev
```

Checks:

```bash
pnpm gate            # QualityGate: format, lint, typecheck, tests, build, e2e → PASS/BLOCK
```

```bash
pnpm check           # the same via Nx (lint + typecheck + test + build)
```

```bash
pnpm check:web       # one group: web | desktop | mobile | browser (projects tagged platform:<group>)
```

```bash
pnpm g:component Popover   # scaffold component + test + story + export
```

```bash
pnpm graph           # interactive project graph
```

## Quality and CI

- **TypeScript:** strict, with `noUncheckedIndexedAccess`, `noImplicitReturns` and friends.
- **ESLint:** `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, React rules, Nx module
  boundaries and `@nx/dependency-checks` (every import declared in its `package.json`).
- **Prettier:** includes `prettier-plugin-tailwindcss`, which sorts classes in `className`, `tv()` and
  `cn()`.
- **Native code:** `rustfmt` + `clippy -D warnings` (Tauri), `clang-format` (C++ / Objective-C++), and
  `swift-format` (Swift, in the iOS build).
- **Git hooks:** pre-commit runs `lint-staged`; pre-push runs the fast QualityGate gates.
- **QualityGate** ([docs](docs/quality-gates.md)) is the single PASS/BLOCK decision for developers,
  CI and AI agents (MCP, `.mcp.json`).
- **CI/CD is manual-only.** Every workflow (CI, native builds, release) runs only through
  `workflow_dispatch`. Native builds are Nx targets (`mobile:build-android`, `mobile:build-ios`) you
  can also run locally. See **[docs/manual-runs.md](docs/manual-runs.md)**.
- **Releases:** the build job (install scripts, no credentials) is separate from the release job
  (`--ignore-scripts`, write token, `NPM_TOKEN`); actions in jobs that can write are pinned to a
  commit SHA. `tools/workspace-tools/src/workflows.test.ts` enforces both.
- **Editor:** `.vscode/` recommends the ESLint, Prettier, Tailwind, Nx, Expo, rust-analyzer and
  clang-format extensions, with format-on-save.

## Caching

- **Local:** `.nx/cache`, on by default; a fully cached run of the workspace takes about a second.
  CI persists it with `actions/cache`.
- **Remote** (optional): set `NX_SELF_HOSTED_REMOTE_CACHE_SERVER` and
  `NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN`. Use Nx Cloud or the bundled `tools/nx-cache-server`,
  which has read/write tokens and immutable entries to mitigate CVE-2025-36852.
  See [docs/remote-cache.md](docs/remote-cache.md).

## Decisions

- [0001 Nx + pnpm (hoisted), just-in-time packages](docs/adr/0001-nx-pnpm-hoisted.md)
- [0002 React Native primitives as the universal base](docs/adr/0002-rn-primitives.md)
- [0003 Design tokens in W3C DTCG](docs/adr/0003-design-tokens.md)
- [0004 NativeWind v5 + Tailwind v4, lightningcss pin](docs/adr/0004-nativewind-v5.md)
- [0005 Utilities beat react-native-web resets in any order](docs/adr/0005-web-cascade.md)
- [0006 One capability API, a native implementation per runtime](docs/adr/0006-platform-bridge.md)

## Status

| Area                                                                 | State                                                                                                                                                                               |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens, Tailwind/NativeWind, UI kit, Storybook + Canvas board        | Done, tested                                                                                                                                                                        |
| Web: Vite, Next.js (SSR), Rsbuild, Expo web                          | Done, E2E                                                                                                                                                                           |
| Electron, browser extension                                          | Done, E2E (real Electron binary, unpacked extension); minified renderer; unsigned DMG built and run on macOS                                                                        |
| Tauri v2                                                             | Done; Rust tests; binary built and run on Linux; unsigned DMG built on macOS                                                                                                        |
| Expo iOS/Android JS bundles (Hermes) with compiled NativeWind styles | Done, verified by export                                                                                                                                                            |
| C++ TurboModule, Expo Module (Swift/Kotlin), native gradient view    | Verified Release runtime on Android/iOS: C++ hash, Hermes, gradient, both themes; manual native CI                                                                                  |
| Publishing to npm                                                    | Configured (`nx release`, `@universal-ds/ui` builds to `dist/`); dry run verified; a real release needs `NPM_TOKEN` in a main-only `release` environment (see docs/remote-cache.md) |

Native runtime captures and reproduction commands: [screenshots](docs/screenshots/README.md),
[package age](docs/adr/0007-package-age.md), [native layout](docs/adr/0009-native-runtime-layout.md).

## License

Apache-2.0
