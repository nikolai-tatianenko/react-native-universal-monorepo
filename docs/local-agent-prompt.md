# Prompt for a local AI coding agent

Paste everything below the line into a local agent (Claude Code, Cursor, etc.) running on a machine
with Node 22+, git and network access. For the iOS steps, the machine must be a Mac with Xcode.

---

You are continuing work on **universal-ds**, a universal design-system monorepo (Nx + pnpm). It targets
iOS, Android, web (Vite, Next.js, Rsbuild), Electron, Tauri and a browser extension. Shared tokens,
a React Native–based UI kit and a cross-platform capability API (C++ TurboModule, Swift/Kotlin Expo
module, Rust, Electron IPC, WebCrypto) are reused everywhere. Work carefully, verify every claim by
running it, and report honestly.

## 0. Ground rules

- Work on branch `claude/dazzling-davinci-osrzg6` (draft PR #1). Do not merge, do not force-push and
  do not rewrite published history.
- **CI/CD is manual-only by design.** Every workflow uses only `workflow_dispatch`. Never add `push:`
  or `pull_request:` triggers.
- Before every push, `pnpm gate` (QualityGate) must report **PASS**. Never skip, delete or weaken a
  test, never use `--no-verify`, never add `eslint-disable` or `@ts-ignore` to get green. Fix the
  cause.
- Make small commits with clear messages, one topic per commit. Format with `pnpm format`.
- Secrets never go into files. If a task needs an account or token (Expo, Cloudflare, Apple,
  signing), **stop and ask me** and list exactly what is needed.
- **Ask before** spending macOS GitHub Actions minutes (billed at 10x on this private repo) or
  creating external resources.
- Keep docs true: update `README.md` (Status table), `docs/manual-runs.md` and the ADRs in
  `docs/adr/` whenever behaviour changes.

## 1. Read first (10 minutes, before changing anything)

`README.md`, `docs/manual-runs.md`, `docs/quality-gates.md`, `docs/adr/0001`–`0006`,
`.qualitygate.yml`, `nx.json`, `pnpm-workspace.yaml`, `eslint.config.mjs`.

Known quirks:

- `lightningcss` is pinned to **1.30.1** through `overrides`, because NativeWind v5 /
  react-native-css needs exactly that version. Do not bump it.
- Tailwind utilities are emitted unlayered under `:root` so they beat react-native-web's reset CSS
  (ADR 0005). Do not "simplify" this.
- `packages/tokens/dist` is generated. The root `prepare` script builds it after install, and
  format/lint need it.
- The QualityGate CLI comes from the vendored tarball `tools/qualitygate-toolbox-0.1.0.tgz`, with a
  `.sha256` next to it.
- The `e2e` Nx target is intentionally not cached.
- On Linux, Electron E2E needs a display: wrap the command in `xvfb-run -a`.
- If the Electron binary download is blocked, set `ELECTRON_SKIP_BINARY_DOWNLOAD=1`. The Electron
  E2E test then skips with a clear reason.

## 2. Check the machine

Report the versions of: `node` (needs ≥ 22.23), `corepack`, `pnpm` (the repo pins `pnpm@10.28.0` via
`packageManager`), `git`, `java` (17), `cargo`/`rustc`, `clang-format`, and, on macOS, `xcodebuild`
and `pod`. Also report whether `ANDROID_HOME` is set and whether `adb`, an emulator and `maestro`
are available. Missing tools only block the tasks that need them, so continue with the rest.

## 3. Clone and install with a 7-day minimum package age

```bash
git clone https://github.com/nikolai-tatianenko/react-native-universal-monorepo.git
cd react-native-universal-monorepo
git checkout claude/dazzling-davinci-osrzg6
corepack enable
```

Supply-chain requirement: **no npm package version newer than 7 days may be installed.**

1. Add `minimumReleaseAge: 10080` (minutes = 7 days) to `pnpm-workspace.yaml`, with a comment
   explaining why. Workspace packages (`@universal-ds/*`) and the local `file:` tarball are not fetched from
   the registry, so they are unaffected. Add `minimumReleaseAgeExclude` only if it is truly needed,
   and justify each entry.
2. A frozen-lockfile install does not re-resolve versions. So check the lockfile itself: list every
   registry package in `pnpm-lock.yaml` whose locked version was published less than 7 days ago. Use
   `pnpm view <name> time --json` and compare dates; write a small script for this.
3. For each too-new package, pick the newest version that is **at least 7 days old** and still
   compatible:
   - Keep `react`/`react-dom` identical.
   - Keep `react-native`, `react-native-web`, `expo-*`, `react-native-reanimated`,
     `react-native-worklets`, `react-native-screens` and `react-native-safe-area-context` within
     Expo SDK 58's `node_modules/expo/bundledNativeModules.json`.
   - Keep `lightningcss` at 1.30.1.

   Then run `pnpm install` so the lockfile is re-resolved under the new rule.

4. Finally run `pnpm install --frozen-lockfile` from a clean clone. It must succeed, and
   `packages/tokens/dist` must exist afterwards. Commit the config and lockfile with a list of the
   downgraded packages (old → new version, publish dates).

## 4. Establish the baseline

```bash
pnpm gate                 # Linux: xvfb-run -a pnpm gate
```

Expect **PASS**. The gates are format, lint, lint-native, typecheck, tests, build and e2e (21
Playwright tests). If anything fails, fix it before starting new work and explain the cause.

## 5. Remaining work, in this order

Each task lists its acceptance criteria. Commit after each one, with `pnpm gate` passing.

### A. Kotlin lint (ktlint)

- Lint `packages/native/device/android/src/**/*.kt`. Preferred: the ktlint Gradle plugin
  (`org.jlleitschuh.gradle.ktlint`, pinned version) in that module's `build.gradle`, so it runs
  inside the Android build. Alternatively, a pinned ktlint CLI whose checksum is verified before
  use.
- Add it to the `native-device` Nx project (`lint-native` target) and to the `lint-native` gate if it
  can run without the Android SDK; otherwise run it in `mobile:build-android`.
- Done when: a violation introduced on purpose fails the check, removing it passes, and the real
  findings are fixed.

### B. Android build locally (needs `ANDROID_HOME`)

`pnpm exec nx run mobile:build-android` produces an APK in `apps/mobile/expo/dist-native/android/`.
Install it on an emulator or device (`adb install`), open the app, tap **Hash** in the Device lab and
confirm:

- the badge says **"C++ TurboModule (JSI, sync)"**;
- the hash of `hello, universal world` is
  `95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3`;
- "Engine" shows React Native · Hermes;
- the native gradient renders;
- light/dark switching works.

Take screenshots.

### C. Mobile runtime E2E with Maestro

- Add `apps/mobile/expo/.maestro/device-lab.yaml`. It should:
  - launch the app and tap **Hash**;
  - assert the texts `C++ TurboModule` and the hash above;
  - toggle Dark and Light;
  - assert the gradient view and the component gallery are visible.
- Nx targets `mobile:e2e-android` (and `mobile:e2e-ios` on macOS) that run the flow against the built
  app.
- Add an optional input `e2e` to `.github/workflows/native.yml` (Android job) that boots an emulator
  (`reactivecircus/android-emulator-runner`, pinned), installs the APK and runs the flow. Keep it
  manual-only.
- Done when: the flow passes locally, and fails when the expected hash is changed.

### D. iOS (macOS only; ask me before using GitHub macOS minutes)

- `pnpm exec nx run mobile:build-ios`, then run the app in the iOS Simulator and repeat the checks
  from B. The badge must say C++ TurboModule, and device info must come from Swift.
- Run `xcrun swift-format lint --strict --recursive packages/native/device/ios`. Fix the findings,
  then make the `--strict` flag permanent in `native.yml`.
- Run the Maestro flow on the simulator.

### E. Rounded corners for the native gradient

`GradientView` ignores `borderRadius` on Android. Add a `cornerRadius` prop:

- iOS: `layer.cornerRadius` + `masksToBounds`.
- Android: `GradientDrawable.cornerRadius` + `clipToOutline`.
- Web: `border-radius`.

Map it from `style.borderRadius` in the JS wrapper. Done when it is verified visually on Android,
iOS (if available) and web.

### F. Publishable `@universal-ds/ui` (and `app`/`platform` if publishing them)

Today these packages export TypeScript source, which only works inside the monorepo.

- Add a `build` that emits ESM `.js` + `.d.ts` into `dist/`, keeping the `.native.ts` and `.web.ts`
  variants as separate files so Metro and web bundlers still pick the right one.
- Use `publishConfig.exports` (or equivalent) so the published package points at `dist`, while the
  workspace keeps consuming source.
- Done when: `pnpm pack` shows only `dist/`, `styles.css`, `package.json`, README and LICENSE, and
  installing the packed tarball into a throwaway Vite + react-native-web app renders a `Button`
  correctly.
- `pnpm release:dry` must still work.

### G. Small fixes

- Tauri `device_info` returns an empty `osVersion`. Use a maintained crate (for example
  `os_info`, pinned) and keep `cargo test` and clippy green.
- The Electron renderer bundle is unminified (about 1 MB). Enable minification for production in
  `electron.vite.config.ts` and check the Electron E2E test still passes.

### H. Toast component (and next components)

- `pnpm g:component Toast` scaffolds it. It needs:
  - an imperative `toast()` API plus a `<Toaster />` host;
  - variants (default/success/danger);
  - auto-dismiss with pause on hover/press;
  - `role="status"` / `aria-live="polite"`;
  - safe-area aware placement on native.
- Write stories (including the Canvas board), Vitest tests and a web E2E check.
- If time allows, add Dialog, Tabs, Select and Tooltip with the same standard: accessible, keyboard
  support on web, both themes.

### I. Faster manual CI

In `.github/workflows/ci.yml`, cache the apt packages (pinned `awalsh128/cache-apt-pkgs-action`, or
equivalent). Skip installing WebKitGTK/Rust when the selected gates don't need them (`tests`,
`lint-native`, `build`). Target: a cached run spends under 2 minutes installing system packages.

### J. Desktop installers (unsigned)

Add a manual workflow `desktop.yml` with an OS matrix (ubuntu, macos, windows; macOS/Windows only
when I opt in through inputs):

- Electron: `electron-builder` → AppImage/DMG/NSIS.
- Tauri: `tauri build` bundles.

Upload them as artifacts. Signing needs secrets, so **ask me**.

### K. Live demos (needs my decision; stop and ask)

Propose hosting for Storybook (with the Canvas board) and one web demo. GitHub Pages on a private
repo needs a paid plan, so the alternatives are Cloudflare Pages or Netlify, and Vercel for Next.js.
Prepare a manual deploy workflow that reads the token from a secret, but do not create accounts or
deploy until I confirm.

## 6. Finish

1. Run a fresh clone, `pnpm install --frozen-lockfile` and `pnpm gate`. It must report **PASS**.
2. Update `README.md` (Status table, screenshots/GIF of the app on phone, desktop and web),
   `docs/manual-runs.md`, and the ADRs: add ADR 0007 for the 7-day package age policy, plus any new
   decisions.
3. Push, then update the PR #1 description (summary + test plan, with what was verified on real
   devices).
4. Report to me:
   - what was done, with evidence (commands and results);
   - what was verified on a real device or simulator, and what only compiles;
   - which packages were downgraded for the 7-day rule;
   - everything blocked and what you need from me (accounts, tokens, approvals).
