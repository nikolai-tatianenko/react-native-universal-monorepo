# Plan: remaining work

Status of the nt-ui universal monorepo and what is left to do. Every item has acceptance criteria;
an item is done only when it has been **run and verified**, not when it merely compiles.

- Branch: `claude/dazzling-davinci-osrzg6` (draft PR #1)
- How to run things: [docs/manual-runs.md](docs/manual-runs.md)
- Prompt for a local AI agent that executes this plan: [docs/local-agent-prompt.md](docs/local-agent-prompt.md)

## Done (verified)

- [x] Nx + pnpm workspace, strict TS, type-aware ESLint, Prettier (+ Tailwind class order),
      dependency checks, module boundaries, git hooks
- [x] Local Nx cache + optional remote cache (Nx Cloud or `tools/nx-cache-server`)
- [x] Design tokens (DTCG → Style Dictionary → Tailwind v4 / NativeWind v5), WCAG AA contrast test
- [x] UI kit (12 components), Storybook + **Canvas board** addon, component generator
- [x] Platform bridge: C++ TurboModule, Swift/Kotlin Expo module, Electron IPC, Tauri (Rust),
      WebCrypto, TypeScript fallback, all tested against the same SHA-256 vectors
- [x] Apps: Vite, Next.js (SSR), Rsbuild, Expo (iOS/Android/web), Electron, Tauri v2, WXT extension
- [x] E2E: 22 Playwright tests (all web targets, Storybook board, extension, real Electron app)
- [x] Tauri binary built and run on Linux; Android APK compiled in CI (C++ + Kotlin)
- [x] Native lint/format: clang-format (C++), rustfmt + clippy (Rust)
- [x] QualityGate as the single PASS/BLOCK decision (local, hooks, CI, MCP), 7/7 gates in a fresh clone
- [x] CI/CD manual-only (`workflow_dispatch`); native builds as Nx targets
      (`mobile:build-android`, `mobile:build-ios`)
- [x] Release config (`nx release`)

## Remaining

### P0: supply chain and baseline

- [ ] **7-day minimum package age.** Add `minimumReleaseAge: 10080` to `pnpm-workspace.yaml`.
      Audit `pnpm-lock.yaml` for versions published less than 7 days ago, and downgrade them to the
      newest compatible version that is at least 7 days old. Keep these constraints:
  - Expo SDK 58 `bundledNativeModules.json`
  - identical `react`/`react-dom`
  - `lightningcss` stays at 1.30.1

  _Done when:_ a fresh clone `pnpm install --frozen-lockfile` + `pnpm gate` → PASS, downgrades are
  listed in the commit, and ADR 0007 is written.

### P1: prove the native layer runs (not just compiles)

- [ ] **Kotlin lint (ktlint).** Use the pinned ktlint Gradle plugin in
      `packages/native/device/android`, or a checksum-verified CLI; wire it into `lint-native`.
  - _Done when:_ a deliberate violation fails the check, and the real findings are fixed.
- [ ] **Android on a device or emulator.** `nx run mobile:build-android` → install → the Device lab
      shows `C++ TurboModule (JSI, sync)`, hash
      `95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3`, a Hermes engine, the
      native gradient, and working light/dark.
  - _Done when:_ screenshots are in `docs/screenshots/`.
- [ ] **The Android showcase screen is blank.** Seen on 2026-11-21 on a Pixel 10 Pro Fold API 34
      emulator (debug build): JS runs and the views mount, but the root `ScrollView` is laid out
      with height 0. Likely cause (unconfirmed): `className` on the third-party `SafeAreaView` in
      `apps/mobile/app/index.tsx` is not mapped on native, so `flex-1` is lost.
  - _Done when:_ the screen renders on that emulator and iOS is checked for the same.
- [ ] **Maestro runtime E2E.** Add `apps/mobile/.maestro/device-lab.yaml`, the Nx targets
      `mobile:e2e-android` / `mobile:e2e-ios`, and an optional `e2e` input in `native.yml`
      (emulator runner).
  - _Done when:_ it passes, and fails if the expected hash is changed.
- [ ] **iOS build and simulator run.** Run `nx run mobile:build-ios` (Mac, or a manual macOS
      dispatch, or EAS) and repeat the Android checks. Fix the `swift-format --strict` findings,
      then make `--strict` permanent.
  - _Decision needed:_ local Mac / GitHub macOS minutes (10x on a private repo) / EAS
    (`EXPO_TOKEN`).

### P2: library and product quality

- [ ] **Native gradient corners.** Add a `cornerRadius` prop:
  - iOS: `layer.cornerRadius`
  - Android: `GradientDrawable.cornerRadius` + `clipToOutline`
  - web: CSS
  - Map it from `style.borderRadius`.
  - _Done when:_ verified visually on each platform.
- [ ] **Publishable `@nt-ui/ui`.** A `dist/` build (ESM + `.d.ts`, keeping the `.native` / `.web`
      variants), and `publishConfig` exports.
  - _Done when:_ `pnpm pack` contains only the build output, the tarball renders a `Button` in a
    throwaway Vite + react-native-web app, and `pnpm release:dry` still works.
- [ ] **Toast.** Generate it with `pnpm g:component Toast`. It needs:
  - a `toast()` API + `<Toaster />`, variants, auto-dismiss with pause;
  - `role="status"` / `aria-live`, safe-area placement on native;
  - stories, Vitest tests and a web E2E check.
- [ ] **More components:** Dialog, Tabs, Select, Tooltip, form fields. Each must be accessible,
      support the keyboard on web, work in both themes, and come with stories and tests.
- [ ] **Small fixes.**
  - Tauri `device_info.osVersion` is empty: use a pinned OS-info crate.
  - The Electron renderer is unminified (about 1 MB): minify the production build.
  - The Electron E2E test and `cargo test` + clippy must stay green.

### P3: delivery and visibility

- [ ] **The release dry run fails before the first release.** `pnpm release:dry` and the Release
      workflow exit 1 at the changelog step: there are no tags yet.
  - _Done when:_ the first-release path is configured (`--first-release` or
    `release.changelog.automaticFromRef`) and the dry run exits 0.
- [ ] **Harden releases before the first real one.**
  - npm rejects provenance from a private repository, and Nx tags before it publishes: drop
    `NPM_CONFIG_PROVENANCE` while the repository is private.
  - Build and publish in separate jobs, so install scripts never see write credentials or OIDC.
  - Pin actions by commit SHA in the jobs that can write.
- [ ] **Faster manual CI.** Cache apt packages, and skip WebKitGTK/Rust when the selected gates
      don't need them.
  - _Done when:_ a cached run spends under 2 minutes installing system packages.
- [ ] **Desktop installers (unsigned).** A manual `desktop.yml` with an OS matrix: Electron
      AppImage/DMG/NSIS and Tauri bundles, uploaded as artifacts.
  - _Decision needed for signing:_ Apple / Windows certificates as secrets.
- [ ] **Live demos.** Storybook (with the Canvas board) plus one web app, via a manual deploy
      workflow.
  - _Decision needed:_ hosting (Cloudflare Pages / Netlify / Vercel; GitHub Pages needs a paid plan
    for private repos) and the token secret.
- [ ] **Make the repository public** (portfolio) once the above is green.
- [ ] **README showcase.** A GIF of the same screen on a phone, in Electron, in Tauri and in the
      browser, with the Device lab naming the implementation that answered.
- [ ] **Write-up.** "One design system for 9 platforms: what broke and how it was fixed", based on
      ADRs 0001–0006.

## Open decisions (owner: you)

| Decision              | Options                                                                          |
| --------------------- | -------------------------------------------------------------------------------- |
| iOS verification      | Local Mac · GitHub macOS dispatch (10x minutes) · EAS cloud build (`EXPO_TOKEN`) |
| Demo hosting          | Cloudflare Pages · Netlify · Vercel · GitHub Pages (paid plan for private repos) |
| Desktop signing       | Unsigned artifacts only · Apple Developer ID + Windows code-signing secrets      |
| npm publishing        | Add `NPM_TOKEN` to a main-only `release` environment, then run Release           |
| Repository visibility | Keep private · make public for the portfolio                                     |

## Rules for anyone continuing

- Before every push, `pnpm gate` must PASS. Never skip or weaken tests, and never use `--no-verify`.
- CI stays manual-only (`workflow_dispatch`).
- No secrets in files. Ask before using paid CI minutes or creating external accounts.
- Keep `README.md` (Status table), `docs/manual-runs.md` and `docs/adr/` accurate.
