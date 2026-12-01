# ADR 0004: NativeWind v5 + Tailwind v4, and the lightningcss pin

**Status:** accepted (revisit when NativeWind v5 is stable)

## Context

The [Expo Tailwind guide](https://docs.expo.dev/guides/tailwind/) uses Tailwind v4 through
NativeWind v5 (`react-native-css`). NativeWind v4 only supports Tailwind v3, which would force two
Tailwind majors in one repo.

## Decision

Use Tailwind v4 everywhere and NativeWind `5.0.0-rc` / `react-native-css` `3.1.0-rc` on native.
The token theme is shared by both entry points in `@universal-ds/tailwind-config`.

`react-native-css` deserializes lightningcss' AST and is only compatible with **lightningcss
1.30.1**: 1.30.2 is rejected explicitly, and 1.31+ fails with `expected an object-like struct
named Specifier`. A workspace-wide `overrides` entry in `pnpm-workspace.yaml` pins it. Tailwind 4.3
works with that version, which is verified by `packages/tailwind-config/test/compile.test.ts`. That
test compiles `native.css` through react-native-css.

## Consequences

Pinned RC dependencies. Upgrades must keep the tailwind-config contract tests green.
