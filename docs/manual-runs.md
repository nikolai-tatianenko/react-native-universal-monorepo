# Running everything manually

Automatic CI/CD is **off**. No workflow runs on push or pull request. Everything runs either on
your machine or from a manual GitHub Actions dispatch.

## On your machine

| What                                                                      | Command                                                                      |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Run and build every app from one screen (mouse or keys)                   | `pnpm dash`                                                                  |
| Full PASS/BLOCK decision (same as CI)                                     | `pnpm gate`                                                                  |
| One gate                                                                  | `pnpm exec qualitygate run --gate lint`                                      |
| Dashboard                                                                 | `pnpm gate:ui`                                                               |
| Format everything (Prettier, Tailwind class order, rustfmt, clang-format) | `pnpm format`                                                                |
| Check formatting                                                          | `pnpm format:check`                                                          |
| Lint (type-aware ESLint, dependency checks, clippy)                       | `pnpm lint`                                                                  |
| Typecheck · tests · builds                                                | `pnpm typecheck` · `pnpm test` · `pnpm build`                                |
| Everything through Nx                                                     | `pnpm check`                                                                 |
| Only what changed vs `main`                                               | `pnpm affected`                                                              |
| E2E (production builds; Linux needs `xvfb-run -a`)                        | `pnpm exec nx run e2e:e2e`                                                   |
| Android APK (needs `ANDROID_HOME`)                                        | `pnpm exec nx run mobile:build-android` → `apps/mobile/dist-native/android/` |
| iOS simulator app (macOS + Xcode)                                         | `pnpm exec nx run mobile:build-ios` → `apps/mobile/dist-native/ios/`         |
| Release build                                                             | `NATIVE_VARIANT=Release pnpm exec nx run mobile:build-android`               |
| Cloud build without local SDKs (EAS)                                      | `pnpm --filter @nt-ui/mobile eas-android` / `eas-ios`                        |
| Release dry run                                                           | `pnpm release:dry`                                                           |

Native builds are Nx targets, so they are cached. Inputs include the native packages' C++, Kotlin
and Swift sources, `app.json` and the lockfile. A second run with no changes is instant.

Git hooks stay on: pre-commit runs `lint-staged`, pre-push runs the fast gates. To skip them once,
use `git commit --no-verify` or `git push --no-verify`. To remove them, run
`pnpm exec simple-git-hooks` after deleting the `simple-git-hooks` block in `package.json`.

## On GitHub (manual dispatch)

From **Actions → workflow → Run workflow**, or with the GitHub CLI:

| Workflow                 | What it runs                                                                                                        | Example                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `CI (manual)`            | QualityGate: all gates or a selection; optional commit status / PR report / remote-cache write / Storybook artifact | `gh workflow run ci.yml --ref <branch> -f gates=all`                    |
| `Native builds (manual)` | `mobile:build-android` and/or `mobile:build-ios` (Debug or Release), artifacts uploaded                             | `gh workflow run native.yml --ref <branch> -f android=true -f ios=true` |
| `Release`                | `nx release` (dry run by default)                                                                                   | `gh workflow run release.yml -f dry-run=false`                          |

To turn automatic CI back on, add a `pull_request:` (and/or `push:`) trigger next to
`workflow_dispatch:` in `.github/workflows/ci.yml`.
