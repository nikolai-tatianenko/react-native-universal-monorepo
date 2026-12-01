# Running everything manually

Automatic CI/CD is **off**. No workflow runs on push or pull request. Everything runs either on
your machine or from a manual GitHub Actions dispatch.

## On your machine

| What                                                                      | Command                                                                                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Run and build every app from one screen (mouse or keys)                   | `pnpm dash`                                                                                                         |
| Full PASS/BLOCK decision (same as CI)                                     | `pnpm gate`                                                                                                         |
| One gate                                                                  | `pnpm exec qualitygate run --gate lint`                                                                             |
| Dashboard                                                                 | `pnpm gate:ui`                                                                                                      |
| Format everything (Prettier, Tailwind class order, rustfmt, clang-format) | `pnpm format`                                                                                                       |
| Check formatting                                                          | `pnpm format:check`                                                                                                 |
| Lint (type-aware ESLint, dependency checks, clippy)                       | `pnpm lint`                                                                                                         |
| Typecheck · tests · builds                                                | `pnpm typecheck` · `pnpm test` · `pnpm build`                                                                       |
| Everything through Nx                                                     | `pnpm check`                                                                                                        |
| Only what changed vs `main`                                               | `pnpm affected`                                                                                                     |
| E2E (production builds; Linux needs `xvfb-run -a`)                        | `pnpm exec nx run e2e:e2e`                                                                                          |
| Android APK (needs `ANDROID_HOME`)                                        | `pnpm exec nx run mobile:build-android` → `apps/mobile/expo/dist-native/android/`                                   |
| iOS simulator app (macOS + Xcode)                                         | `pnpm exec nx run mobile:build-ios` → `apps/mobile/expo/dist-native/ios/`                                           |
| Release build                                                             | `NATIVE_VARIANT=Release pnpm exec nx run mobile:build-android`                                                      |
| Unsigned Electron installer for this OS (DMG · NSIS · AppImage)           | `pnpm exec nx run desktop-electron:dist` → `apps/desktop/electron/release/`                                         |
| Unsigned Tauri bundles for this OS (needs Rust; WebKitGTK on Linux)       | `pnpm exec nx run desktop-tauri:app:build -- --bundles dmg` → `apps/desktop/tauri/src-tauri/target/release/bundle/` |
| Cloud build without local SDKs (EAS)                                      | `pnpm --filter @universal-ds/mobile eas-android` / `eas-ios`                                                        |
| Release dry run                                                           | `pnpm release:dry`                                                                                                  |
| Pack `@universal-ds/ui` as it would be published (`dist/` build)          | `pnpm exec nx run ui:build && pnpm --filter @universal-ds/ui pack`                                                  |

Native builds are Nx targets, so they are cached. Inputs include the native packages' C++, Kotlin
and Swift sources, `app.json` and the lockfile. A second run with no changes is instant.

Git hooks stay on: pre-commit runs `lint-staged`, pre-push runs the fast gates. To skip them once,
use `git commit --no-verify` or `git push --no-verify`. To remove them, run
`pnpm exec simple-git-hooks` after deleting the `simple-git-hooks` block in `package.json`.

## On GitHub (manual dispatch)

From **Actions → workflow → Run workflow**, or with the GitHub CLI:

| Workflow                      | What it runs                                                                                                                             | Example                                                                    |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `CI (manual)`                 | QualityGate: all gates or a selection; optional commit status / PR report / remote-cache write / Storybook artifact                      | `gh workflow run ci.yml --ref <branch> -f gates=all`                       |
| `Native builds (manual)`      | `mobile:build-android` and/or `mobile:build-ios` (Debug or Release), artifacts uploaded                                                  | `gh workflow run native.yml --ref <branch> -f android=true -f ios=true`    |
| `Desktop installers (manual)` | Unsigned Electron (AppImage/DMG/NSIS) and Tauri (AppImage + deb/DMG/NSIS) builds, artifacts uploaded; Linux always, macOS/Windows opt-in | `gh workflow run desktop.yml --ref <branch> -f macos=true -f windows=true` |
| `Release`                     | `nx release` (dry run by default; a real one only from `main`: a read-only `build` job, then `release` publishes)                        | `gh workflow run release.yml -f dry-run=false`                             |

`CI (manual)` installs only what the selected gates use: WebKitGTK and the Rust cache for
`lint-native` and `tests`, clang-format for `format`, Xvfb and Chromium for `e2e`. The apt packages
are restored from the Actions cache (`awalsh128/cache-apt-pkgs-action`, pinned by commit), so a
second run with the same package list skips `apt-get`.

To turn automatic CI back on, add a `pull_request:` (and/or `push:`) trigger next to
`workflow_dispatch:` in `.github/workflows/ci.yml`.

## Workspace snapshots and package compatibility

`pnpm dash` and `pnpm dashboard` open the existing mouse/keyboard task manager.
Interactive quit stops tasks it started. `pnpm dashboard --once` and `--json` inspect existing
processes without starting or stopping them. These observations are scoped to this checkout;
an open default port does not prove app ownership. Missing process inspection is reported as
unknown. Device/simulator apps require Maestro verification separately.

Run `pnpm audit:age` to audit every registry package in the lockfile against the seven-day
minimum age. The report is `.qualitygate/package-age.json`; missing publication dates or
registry failures fail the audit. Review compatible downgrades before changing manifests.

`pnpm gate` includes the package-age audit and SDK compatibility check. Run
`pnpm check:compatibility` for a quick check of React/React DOM, lightningcss and every
Expo-bundled dependency declared by mobile. Required peers are explicitly declared;
`auto-install-peers=false` prevents selection of unpinned latest peers.

If Storybook's E2E port 4177 is occupied by another application, run
`E2E_STORYBOOK_PORT=4277 pnpm gate` (or the E2E target). The Storybook server is always
started by Playwright; an occupied port fails instead of reusing a foreign application.
The existing browser assertions and timeouts are unchanged.

## Kotlin and Swift lint

`pnpm exec nx run native-device:lint-native` runs pinned ktlint 1.8.0 without Gradle or the
Android SDK. It requires Java 17+ (`JAVA_HOME` when the system Java launcher is not configured).
The Maven Central JAR is cached under `.cache/native-lint` and its pinned SHA-256 is checked
before every execution, including cached bytes. `KTLINT_CACHE_DIR` can move that local cache.

Use `pnpm --filter @universal-ds/native-device format-kotlin` to format Kotlin. Run
`node tools/native-lint/ktlint.mjs --self-test` for the valid/invalid Kotlin proof; the tooling
tests also reject a corrupt cache before Java starts. Both CI workflows remain manual-only.
The iOS workflow now enforces `xcrun swift-format lint --strict --recursive packages/native/device/ios`.

### Native runtime E2E (Maestro)

Install Maestro 2.11.0 and boot a local Android emulator or iOS simulator. These targets build a
self-contained **Release** app, install it, and run `apps/mobile/expo/.maestro/device-lab.yaml`:

```sh
pnpm exec nx run mobile:e2e-android
pnpm exec nx run mobile:e2e-ios
```

Set `ANDROID_SERIAL` or `IOS_SIMULATOR_UDID` when more than one device is booted. Android defaults
to emulators; a physical device requires explicit selection. Set `ANDROID_ABIS=arm64-v8a` for an
ARM64 emulator, or `x86_64` for the manual Ubuntu workflow. The runner checks APK ABI metadata and
iOS host architecture before installing. A Debug/dev-launcher build cannot establish standalone
runtime behavior and is rejected.

To reuse an existing Release artifact from the same checkout, use `MOBILE_E2E_SKIP_BUILD=1`.
Build outputs include `build-info.json`; keep it alongside the binary. Reports and debugging
artifacts go to `.qualitygate/mobile-e2e/<platform>/`; screenshots go to
`docs/screenshots/<platform>/` by default (`MOBILE_E2E_SCREENSHOT_ROOT` changes the root,
for example to `.qualitygate/mobile-captures` for clean-checkout verification). The flow checks Hermes, the C++ implementation badge, the exact
SHA-256 vector, gallery controls, the native gradient and both themes.

The manual Native workflow has an optional `e2e` input for Android. It forces Release, verifies
the pinned Maestro ZIP checksum, boots an x86_64 emulator and uploads runtime evidence. Dispatching
that workflow remains an explicit action; adding the input does not run CI.

After a positive run, prove that the same installed binary rejects an incorrect expected hash:

```sh
node tools/mobile-e2e/negative-hash.mjs android emulator-5554
node tools/mobile-e2e/negative-hash.mjs ios <simulator-udid>
```

This creates a temporary copy of the flow, replaces the expected hash with 64 zeros, and requires
Maestro to fail specifically at that assertion. An unrelated launch or selector error fails the
proof. Keep `.qualitygate/mobile-e2e/<platform>/negative/{report.xml,proof.json}` as evidence.
