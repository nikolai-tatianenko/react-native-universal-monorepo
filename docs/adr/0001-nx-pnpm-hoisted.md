# ADR 0001: Nx + pnpm workspaces with a hoisted node_modules

**Status:** accepted

## Context

The repo targets Metro (React Native), Vite, Next.js, Rsbuild, Electron and Tauri. They all have to
resolve one copy of `react`, `react-native` and `react-native-web`.

## Decision

- **Nx** for the project graph, caching (local plus optional remote), `affected` CI, module-boundary
  linting, generators and later `nx release`. Projects are defined by `package.json` (with an `nx`
  key for tags and target overrides), so every package keeps working with plain `pnpm` scripts.
- **pnpm** with `node-linker=hoisted`. Isolated installs are faster to break than to debug with
  Metro and Electron packaging. Hoisting trades strictness for compatibility. Strictness comes back
  from ESLint module boundaries and from pnpm's lockfile.
- Internal packages are **just-in-time**: `@universal-ds/ui` exports TypeScript source and each app's
  bundler compiles it. No build step means instant HMR across packages. Publishing (phase 8) adds a
  build.

## Consequences

Phantom dependencies are possible with hoisting. We mitigate this by declaring every dependency in
the package that imports it, and with `@nx/dependency-checks` later.
