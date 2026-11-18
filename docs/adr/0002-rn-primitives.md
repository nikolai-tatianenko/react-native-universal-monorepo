# ADR 0002: React Native primitives as the universal component base

**Status:** accepted

## Options

1. **DOM components + separate native components** behind a shared API. This gives the best web
   output, but every component is written twice.
2. **React Native primitives everywhere**, rendered on the web by react-native-web. Write once.
   Web output is DOM with atomic CSS, good enough for app UIs.

## Decision

Option 2. Components render `View`, `Text`, `Pressable` and `TextInput` from
`react-native-css/components/*`. These wrappers translate `className`:

- **Native:** look up the stylesheet compiled at build time by NativeWind.
- **Web:** pass `{ $$css: true, className }` to react-native-web, which emits real CSS classes.

Importing the wrappers directly (instead of relying on NativeWind's Babel import rewrite) means
**any web bundler works with no plugin**: Vite, Next.js, Rsbuild, Storybook, Vitest.

When a component truly needs a DOM- or platform-specific implementation, use file suffixes
(`Component.web.tsx` / `Component.native.tsx`). See `src/theme/color-scheme*.ts`.

## Consequences

- RN has no style inheritance. Containers publish label classes through `TextClassContext`.
- react-native-web injects **unlayered** reset CSS, which beats Tailwind's `@layer utilities`.
  `web.css` therefore imports Tailwind utilities unlayered (covered by a test).
