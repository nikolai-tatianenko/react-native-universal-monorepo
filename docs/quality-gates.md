# QualityGate: one PASS/BLOCK decision

This repository is wired to [QualityGate](https://github.com/nikolai-tatianenko/quality-gates).
It runs the project's own checks and gives developers, CI and AI agents the same decision, with
evidence (findings with file and line, logs, reports).

| Where     | How                                                                                                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Locally   | `pnpm gate` (all gates) · `pnpm gate:ui` (dashboard) · `pnpm exec qualitygate run --gate lint`                                                                                                                                                                                                             |
| Git       | `pre-commit`: lint-staged (eslint --fix, prettier) · `pre-push`: format, lint, typecheck, tests                                                                                                                                                                                                            |
| CI        | `.github/workflows/ci.yml` runs `qualitygate run` as the only decision; the report goes to the job summary, a SARIF file and an artifact                                                                                                                                                                   |
| PR        | trusted `publish` job (reporter from the default branch, so it works once merged there; `gates=all` only; a report, not an attestation: a branch can edit its own workflow) sets a commit status; set the repository variable `QUALITYGATE_PR_MODE` to `description` or `comment` to also report on the PR |
| AI agents | `.mcp.json` registers the QualityGate MCP server (`list_gates`, `run_gates`, `get_run`)                                                                                                                                                                                                                    |

## Gates (`.qualitygate.yml`)

| Gate        | Runs                                                                                                                               | Evidence                                           |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `format`    | `prettier --check .`                                                                                                               | log · `fix: pnpm run format`                       |
| `lint`      | type-aware ESLint over the whole workspace                                                                                         | `eslint-json` findings · `fix: eslint --fix`       |
| `typecheck` | `nx run-many -t typecheck` (strict TS in every project)                                                                            | log                                                |
| `tests`     | `nx run-many -t test`: Vitest, WCAG token contrast, Tailwind/NativeWind contract, C++ TurboModule core, Rust (Tauri), cache server | log                                                |
| `build`     | `nx run-many -t build build-storybook export` (web apps, Storybook, Expo iOS/Android/web bundles, desktop, extension)              | log                                                |
| `e2e`       | Playwright against the production builds, the extension and the Electron app                                                       | `playwright-json` findings, screenshots and traces |

Gates that call Nx share its cache, so a repeated decision is fast. The `e2e` Nx target is
deliberately not cached: QualityGate only accepts a report written by the current run, so the
browser verdict always comes from a real run.

## Installing the CLI

The CLI is not on npm yet. `tools/qualitygate-toolbox-0.1.0.tgz` (with its `.sha256`) was built
from the QualityGate repository with `pnpm pack:local` and is installed as a root dev dependency.
To upgrade, build a new tarball there, replace both files and run
`pnpm add -D -w ./tools/qualitygate-toolbox-<version>.tgz`.
