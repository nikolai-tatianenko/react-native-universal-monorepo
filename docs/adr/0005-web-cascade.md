# ADR 0005: Tailwind utilities beat react-native-web resets in any stylesheet order

**Status:** accepted

## Context

react-native-web injects **unlayered** atomic reset classes at runtime, for example
`background-color: transparent` on every `View`. Two problems follow:

1. Tailwind v4 emits utilities inside `@layer utilities`. Unlayered CSS always beats layered CSS,
   so `bg-primary` lost to the reset (Storybook rendered transparent buttons).
2. Unlayering alone isn't enough. Where RNW's `<style>` ends up relative to the app's CSS depends on
   the bundler. Vite puts it before; Next.js SSR (via `useServerInsertedHTML`) puts it after, so
   equal specificity still lost there.

## Decision

`@universal-ds/tailwind-config/web.css` emits utilities **unlayered and scoped under `:root`**:

```css
:root {
  @tailwind utilities;
}
```

This gives every utility a specificity of (0,2,0) instead of RNW's (0,1,0), so utilities win in any
order. Inline `style` props still override classes, matching React Native semantics. Theme and
preflight stay layered so app CSS can override them.

## Verification

- Contract test: `packages/tailwind-config/test/compile.test.ts`
- E2E: `apps/e2e/tests/web.spec.ts` checks the computed `background-color` of a primary button on
  Vite, Rsbuild, Next.js (also with JavaScript disabled) and Expo web.

## Consequences

A utility class placed on `<html>` itself does not match (`:root .x` targets descendants). No
component does this.
