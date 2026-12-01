# Plan: remaining work

Status of the universal-ds universal monorepo and what is left to do. Every item has acceptance criteria;
an item is done only when it has been **run and verified**, not when it merely compiles.

- Branch: `main`
- How to run things: [docs/manual-runs.md](docs/manual-runs.md)
- Prompt for a local AI agent that executes this plan: [docs/local-agent-prompt.md](docs/local-agent-prompt.md)

## Done (verified)

- [x] Nx + pnpm workspace, strict TS, type-aware ESLint, Prettier (+ Tailwind class order),
      dependency checks, module boundaries, git hooks
- [x] Local Nx cache + optional remote cache (Nx Cloud or `tools/nx-cache-server`)
- [x] Design tokens (DTCG → Style Dictionary → Tailwind v4 / NativeWind v5), WCAG AA contrast test
- [x] UI kit (19 components), Storybook + **Canvas board** addon, component generator
- [x] Platform bridge: C++ TurboModule, Swift/Kotlin Expo module, Electron IPC, Tauri (Rust),
      WebCrypto, TypeScript fallback, all tested against the same SHA-256 vectors
- [x] Apps: Vite, Next.js (SSR), Rsbuild, Expo (iOS/Android/web), Electron, Tauri v2, WXT extension
- [x] E2E: 37 Playwright tests (all web targets, Storybook board, Toast/Dialog/Tabs, form
      components, extension, real Electron app)
- [x] Tauri binary built and run on Linux; Android APK compiled in CI (C++ + Kotlin)
- [x] Native lint/format: clang-format (C++), rustfmt + clippy (Rust)
- [x] QualityGate as the single PASS/BLOCK decision (local, hooks, CI, MCP), 7/7 gates in a fresh clone
- [x] CI/CD manual-only (`workflow_dispatch`); native builds as Nx targets
      (`mobile:build-android`, `mobile:build-ios`)
- [x] Release config (`nx release`)

## Remaining

### P0: supply chain and baseline

- [x] **7-day minimum package age.** Add `minimumReleaseAge: 10080` to `pnpm-workspace.yaml`.
      Audit `pnpm-lock.yaml` for versions published less than 7 days ago, and downgrade them to the
      newest compatible version that is at least 7 days old. Keep these constraints:
  - Expo SDK 58 `bundledNativeModules.json`
  - identical `react`/`react-dom`
  - `lightningcss` stays at 1.30.1

  Run `pnpm audit:age` to inspect every locked registry version and retain
  `.qualitygate/package-age.json`; registry failures or missing dates block verification.

  _Done when:_ the age audit and a fresh clone `pnpm install --frozen-lockfile` + `pnpm gate` → PASS, downgrades are
  listed in the commit, and ADR 0007 is written.

### P1: prove the native layer runs (not just compiles)

- [x] **Kotlin lint (ktlint).** Use the pinned ktlint Gradle plugin in
      `packages/native/device/android`, or a checksum-verified CLI; wire it into `lint-native`.
  - _Done when:_ a deliberate violation fails the check, and the real findings are fixed.
- [x] **Android on a device or emulator.** `nx run mobile:build-android` → install → the Device lab
      shows `C++ TurboModule (JSI, sync)`, hash
      `95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3`, a Hermes engine, the
      native gradient, and working light/dark.
  - _Done when:_ screenshots are in `docs/screenshots/`.
- [x] **Original Android API 34 regression recheck.** The blank-root fix is ported and verified
      on Android 17 ARM64 and iOS 27.2. On 2026-11-28 the Release app ran the full Maestro flow on
      the Pixel_10_Pro_Fold_API34 emulator (system image android-34, ARM64): the screen rendered and
      every step passed ([captures](docs/screenshots/README.md#interactive-components-2026-11-28)).
- [x] **Maestro runtime E2E.** Add `apps/mobile/expo/.maestro/device-lab.yaml`, the Nx targets
      `mobile:e2e-android` / `mobile:e2e-ios`, and an optional `e2e` input in `native.yml`
      (emulator runner).
  - _Done when:_ it passes, and fails if the expected hash is changed.
- [x] **iOS build and simulator run.** Run `nx run mobile:build-ios` (Mac, or a manual macOS
      dispatch, or EAS) and repeat the Android checks. Fix the `swift-format --strict` findings,
      then make `--strict` permanent.
  - _Verified:_ local Mac, Release builds, Android 17 ARM64 emulator and iOS 27.2 simulator.
    Both Maestro flows pass; changing the expected hash fails at the exact assertion.
    Native screenshots are retained in `docs/screenshots/`; no paid CI/EAS was used.

### P2: library and product quality

- [x] **Native gradient corners.** `cornerRadius` on `GradientView`: iOS `layer.cornerRadius` +
      `masksToBounds`, Android `GradientDrawable.cornerRadius` (dp → px) + `clipToOutline`, web
      `border-radius` + `overflow: hidden`; taken from `style.borderRadius` when the prop is not
      given (Vitest, `packages/native/device`). ktlint and `swift-format --strict` pass.
  - Seen working on the Pixel 10 Pro Fold API 34 emulator and the iPhone 18 Pro simulator before it
    was ported onto the current `main`, and again in Release builds of the current code on both
    (2026-11-28, rounded gradient in the captures).
  - On React Native 0.88 (New Architecture) `style.borderRadius` alone already clips the native
    view on Android, so the prop mainly matters for iOS and for an explicit radius.
- [x] **Publishable `@universal-ds/ui`.** `nx run ui:build` (`packages/ui/scripts/build.ts`) emits ESM
      `.js` + `.d.ts` into `dist/`, one file per source file. Platform variants stay separate files
      and are imported without an extension (so Metro / a react-native-web config still picks one);
      every other relative import is made explicit (`.js`, `/index.js`). `publishConfig` points
      `main` / `types` / `exports` at `dist/`; the workspace keeps consuming `src/`. The top-level
      `react-native` field is gone (pnpm cannot override it at publish time; Metro uses `exports`).
      `styles.css` registers `dist/` with Tailwind as well as `src/`.
  - Verified: `scripts/build.test.ts` packs the package and asserts the tarball holds only
    `dist/`, `styles.css`, `package.json`, `README.md`, `LICENSE`, with `dist` entry points and no
    `workspace:` ranges. The packed `ui` + `tokens` + `tailwind-config` tarballs, installed into a
    throwaway Vite 8 + react-native-web app outside the repo (pnpm, isolated linker), render a
    `Button` in Chromium (Playwright): background equals the `--uds-primary` token, a click updates
    state, no console errors. `pnpm release:dry` still exits 0.
  - Not verified: the published package under Metro (iOS/Android) or webpack/Next.js. Webpack
    treats `.js` in a `"type": "module"` package as fully specified, so the extensionless variant
    imports (`./color-scheme`) need `resolve.fullySpecified: false` there (Next.js and Rsbuild set
    it for some rules; untested). `tokens` and `tailwind-config` still ship without a README.
- [x] **Toast.** `toast()` / `toast.success()` / `toast.danger()` / `toast.dismiss()` + `<Toaster />`
      (`packages/ui/src/components/toast`). Variants default/success/danger; auto-dismiss (5 s)
      that pauses on hover, press and focus; the Toaster is a `role="status"` `aria-live="polite"`
      region (plus `announceForAccessibility` on iOS); on native it sits inside the safe area
      (`react-native-safe-area-context`, a required peer because the native build imports it
      statically; read through its context so a missing provider just means no insets; guarded by
      `packages/ui/scripts/manifest.test.ts`). `<Toaster limit>` dismisses the toasts it pushes
      out, so they never resurface later. Verified: 11 Vitest tests, 3 Storybook E2E tests (live
      region, hover pause with a fake clock, dismiss, dark tokens), stories on the Canvas board.
  - _On a device (2026-11-28):_ shown from the showcase screen on the iPhone 18 Pro simulator and
    the Pixel 10 Pro Fold API 34 emulator, above the home indicator / navigation bar
    ([captures](docs/screenshots/README.md#interactive-components-2026-11-28)). The iOS
    VoiceOver announcement was not checked.
- [x] **Dialog** (`packages/ui/src/components/dialog`): React Native `<Modal>`, which
      react-native-web renders as `role="dialog"` + `aria-modal` with a Tab focus trap, Escape to
      close and focus returned to the trigger; named/described by `DialogTitle` /
      `DialogDescription`; backdrop tap closes (opt-out); Android back closes. Verified: 8 Vitest
      tests and 3 Storybook E2E tests (focus trap both ways, Escape, focus return, backdrop, light +
      dark). Opened and cancelled through Maestro on the iPhone 18 Pro simulator and the Pixel 10 Pro
      Fold API 34 emulator (2026-11-28).
- [x] **Tabs** (`packages/ui/src/components/tabs`): `tablist` / `tab` / `tabpanel` wired by id,
      roving tabindex, Arrow keys (Left/Right or Up/Down when vertical), Home/End, disabled tabs
      skipped. Verified: 8 Vitest tests and 2 Storybook E2E tests (keyboard, dark tokens).
- [x] **More components:** Dialog, Tabs (above), Select, Tooltip, form fields. Each must be
      accessible, support the keyboard on web, work in both themes, and come with stories and tests.
  - [x] **Select, Tooltip, TextField, Checkbox** (Switch already existed; it now also toggles on
        Space). Vitest through react-native-web, stories (also on the Canvas board) and web E2E
        (`apps/e2e/tests/form-components.spec.ts`) cover roles, `aria-describedby`/`aria-invalid`,
        keyboard and both themes. Tooltip adds `onLongPress` only on native: on web it would
        make react-native-web swallow `onPress` after a slow click (Vitest regression test).
        Native (2026-11-28): on the showcase screen, and Maestro types into the Text Field, picks a
        Select option, ticks the Checkbox, switches Tabs and long-presses the Tooltip on the
        iPhone 18 Pro simulator and the Pixel 10 Pro Fold API 34 emulator. That run caught a
        native bug: the long-press tooltip hid while the finger was still down; it now stays until
        release and hides `hideAfter` ms later (Vitest regression test).
- [x] **Small fixes.**
  - Tauri `device_info.osVersion` comes from `os_info` (pinned `=3.15.0`, no default features); an
    undetectable version stays empty rather than "Unknown". Its new transitive `nix` is held at
    0.31.3 (0.31.4 was younger than 7 days). Regression test `device_info_reports_the_os_version`
    failed before the fix.
  - The Electron renderer is minified: 1.05 MB → 0.41 MB. The Electron E2E suite asserts the built
    renderer stays under 600 KB (failed before the fix).
  - Verified on macOS: `cargo test` (4/4), `cargo clippy --all-targets -D warnings`,
    `cargo fmt --check`, Electron E2E (2/2).

### Workspace dashboard

- [x] **React Ink dashboard.** `pnpm dash` / `pnpm dashboard` opens the mouse/keyboard
      process manager already on main. `--once` / `--json` provide read-only process snapshots.
      Interactive quit stops only tasks started by the dashboard; snapshots leave apps running.

- [x] **Tooltip on hover meets WCAG 1.4.13.** The bubble now takes the pointer, a `hideDelay`
      (100 ms) bridges the gap from the trigger, and it stays while the trigger keeps focus.
      Escape still dismisses it. Unit tests plus an E2E check that moves the mouse onto the bubble
      (it failed against the old component).

### P3: delivery and visibility

- [x] **The release dry run fails before the first release.** `release.changelog.automaticFromRef`
      in `nx.json`: with no tag yet, each changelog starts at the package's first commit.
  - Verified: `pnpm release:dry` exits 0 and creates no tag or commit; in a fresh clone (no tags)
    the dry-run job's steps (`pnpm install`, build, `nx release --dry-run --yes`, which includes the
    publish dry run) exit 0. The first release resolves to `0.1.1` from conventional commits; pass
    the specifier `0.1.0` to publish the current versions instead.
- [x] **Harden releases before the first real one.**
  - `NPM_CONFIG_PROVENANCE` and `id-token: write` are gone while the repository is private (npm
    rejects provenance from a private repository, after Nx has pushed the tags). `release.yml`
    says how to turn both back on together once it is public.
  - A real release is two jobs: `build` (read-only, no secrets; the only job that runs dependency
    install scripts; uploads `tokens` / `ui` `dist/`) and `release` (`contents: write` +
    `NPM_TOKEN`; `pnpm install --ignore-scripts`, downloads `dist/`, runs `nx release`). `nx.json`
    has no `preVersionCommand`, so Nx builds nothing next to the credentials, and the released
    packages have no lifecycle scripts.
  - Every action in `release.yml` and `ci.yml` (both jobs there can write) is pinned to a full
    commit SHA with the version in a comment (current majors kept).
  - `tools/workspace-tools/src/workflows.test.ts` enforces all of it (each rule seen failing on a
    deliberate violation); actionlint 1.7.12 with shellcheck 0.11.0 (checksum-verified downloads)
    reports nothing.
  - Verified locally: in a fresh clone installed with `--ignore-scripts` and the `dist/` of the
    build job copied in, `nx release --dry-run --yes` exits 0 and runs no build.
  - Not verified: a real run on GitHub (artifact upload/download, tag push, `npm publish`); it
    needs the `release` environment with `NPM_TOKEN`. Nx still pushes tags before it publishes, so
    a failed publish leaves tags to delete by hand.
- [ ] **Faster manual CI.** Cache apt packages, and skip WebKitGTK/Rust when the selected gates
      don't need them.
  - _Done when:_ a cached run spends under 2 minutes installing system packages.
  - _Implemented, not verified on GitHub:_ a "Choose system packages" step maps the selected gates to
    what they use (WebKitGTK + Rust cache for `lint-native`/`tests`, clang-format for `format`, Xvfb
    and Chromium for `e2e`) and refuses unknown gates; apt packages come from
    `awalsh128/cache-apt-pkgs-action` v1.6.3 pinned by commit. The selection script is unit-tested
    for every gate (`workflows.test.ts`) and actionlint 1.7.12 passes. Left: dispatch `ci.yml`
    twice (agents may not dispatch workflows) and read the install-step timings of the second run.
- [ ] **Desktop installers (unsigned).** A manual `desktop.yml` with an OS matrix: Electron
      AppImage/DMG/NSIS and Tauri bundles, uploaded as artifacts.
  - _Decision needed for signing:_ Apple / Windows certificates as secrets.
  - _Implemented:_ `.github/workflows/desktop.yml` (Linux always; macOS and Windows via boolean
    inputs; `contents: read`, no secrets, no signing) runs `nx run desktop-electron:dist` and
    `nx run desktop-tauri:app:build -- --bundles <list>`. Verified locally on macOS arm64: the
    Electron DMG (app launches and hashes over IPC) and the Tauri DMG build with the exact CI
    commands, both only ad-hoc signed. Left: dispatch the workflow (agents may not) to verify the
    Linux AppImage/deb and the Windows NSIS builds and the artifact uploads.
- [x] **Live demos: web app and Storybook.** `pages.yml` (manual) builds both read-only and
      deploys them to GitHub Pages from the default branch through the `github-pages` environment:
      the Vite web app at <https://nikolai-tatianenko.github.io/react-native-universal-monorepo/>,
      Storybook at <https://nikolai-tatianenko.github.io/react-native-universal-monorepo/storybook/>.
      Vite builds with `base: './'`, so both work under the repository subpath; checked locally
      under that subpath before each deploy. First (Storybook-only) deploy 2026-11-29, run 46214594491.
- [ ] **Device checks still open.**
  - [ ] Toast: the iOS VoiceOver announcement (`announceForAccessibility`), by hand on a device or
        simulator with VoiceOver on.
  - [ ] Galaxy Tab S7 (Android tablet): rerun `device-lab.yaml` once it is connected again; the
        theme assertions now match by id.
  - [ ] Upgrade the local Maestro from 2.0.2 to 2.11.0 (the version CI and
        `apps/mobile/expo/scripts/maestro.mjs` expect), then rerun both phone flows.
- [x] **Make the repository public** (portfolio), 2026-11-29, after a full-history secret scan.
  - [ ] Turn npm provenance (`NPM_CONFIG_PROVENANCE` + `id-token: write`) back on in
        `release.yml` before the first real release, as its comment describes.
- [x] **README showcase** (2026-12-01). `docs/screenshots/every-device.gif` and `every-device.png`:
      the new home page on an iPhone 18 Pro simulator (iOS 27.2), a Pixel 7 Pro emulator
      (API 33), the browser, the extension popup and Electron, captured from Release and
      production builds and scrolled together through the hero, the device lab after Hash and
      the components.
  - [ ] Tauri is missing from it: capturing its window needs Screen Recording permission for the
        terminal. `tauri-desktop.png` is still the earlier Linux capture of the old screen.
- [x] **Renamed to universal-ds** (2026-12-01): `@universal-ds/*` packages, `--uds-*` CSS
      variables, `Uds*` native classes, `dev.universalds.*` bundle ids. Publishing needs the npm
      scope `@universal-ds`.
- [x] **Premium home page** (2026-12-01): dark indigo product page with a live runtime strip;
      the dark theme uses the new `ink` scale.
- [x] **Apps grouped by platform** (2026-11-30): `apps/web/{vite,next,rsbuild,storybook}`,
      `apps/desktop/{electron,tauri}`, `apps/mobile/expo`, `apps/browser/extension`; `apps/e2e`
      tests all of them. Nx project names did not change. Each group has `pnpm check:<group>`
      (every target of the projects tagged `platform:<group>`); `pnpm gate` still runs every
      group together. `tools/workspace-tools/src/layout.test.ts` (part of the `tests` gate) keeps
      folders, tags, workspace globs and the group scripts in sync.
- [ ] **Write-up.** "One design system for 9 platforms: what broke and how it was fixed", based on
      ADRs 0001–0006.

## Open decisions (owner: you)

| Decision        | Options                                                                     |
| --------------- | --------------------------------------------------------------------------- |
| Desktop signing | Unsigned artifacts only · Apple Developer ID + Windows code-signing secrets |
| npm publishing  | Add `NPM_TOKEN` to a main-only `release` environment, then run Release      |

## Rules for anyone continuing

- Before every push, `pnpm gate` must PASS. Never skip or weaken tests, and never use `--no-verify`.
- CI stays manual-only (`workflow_dispatch`).
- No secrets in files. Ask before using paid CI minutes or creating external accounts.
- Keep `README.md` (Status table), `docs/manual-runs.md` and `docs/adr/` accurate.
