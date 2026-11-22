# ADR 0008: Ink terminal dashboard with its own mouse input

**Status:** accepted

(0007 is reserved by Plan.md for the package age policy.)

## Context

There are eight apps (ten run modes) with different targets and ports, and `pnpm build` covers only
some of them. We want one screen to run, stop and build them, usable with the mouse.

## Decision

- **Ink 8** in `tools/dashboard`. OpenTUI has mouse support built in but needs Node 26.4+ or Bun,
  and the repo is on Node 22.
- **Mouse input is ours** (`src/core/mouse.ts`). Ink 8 drops mouse reports before `useInput`, so a
  filter takes them off stdin and passes the keys on. Clickable boxes are hit-tested with
  `measureElement`.
- **Every action is an Nx target**, so the cache and the dependency graph stay the same as in CI.
- **Builds run one at a time**: they share Nx outputs, Gradle, Xcode and Cargo.
- **Stopping walks the process tree**: the process group alone misses tools that start their own.
  Shared processes (Android emulator, Gradle and Nx daemons, adb) are left running. Nx kills every
  descendant when stopped, so their parent is killed first to move them out of its tree.
- **The machine is not modified.** Cargo and the Android SDK are found in their standard places for
  child processes only; anything else missing is shown with its fix.

## Consequences

- `ink>@alcalzone/ansi-tokenize` is pinned to 0.3.1 until a newer version is 7 days old.
- While the mouse is captured the terminal cannot select text: press `m` to release it.
- macOS and Linux only: stopping relies on POSIX process groups and `ps`.
- A new app needs a row in `src/core/catalog.ts`; a test fails until it has one.
