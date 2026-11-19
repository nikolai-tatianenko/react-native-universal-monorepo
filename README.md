# nt-ui: universal design system monorepo

One set of **design tokens** and **components** for **iOS, Android, web, Electron, Tauri and browser
extensions**, in an **Nx** monorepo with Tailwind CSS on the web and NativeWind on React Native.

```tsx
// The same code renders natively on iOS/Android and as DOM on every web target.
<Card>
  <CardHeader>
    <CardTitle>Sign in</CardTitle>
    <CardDescription>Use your work email to continue.</CardDescription>
  </CardHeader>
  <CardFooter>
    <Button variant="outline">Cancel</Button>
    <Button className="flex-1">Continue</Button>
  </CardFooter>
</Card>
```

## Architecture

```mermaid
flowchart TD
  T["@nt-ui/tokens<br/>W3C DTCG JSON → Style Dictionary"] -->|theme.css · colors.*.css · typed JS| C["@nt-ui/tailwind-config<br/>web.css · native.css"]
  T --> U
  C --> U["@nt-ui/ui<br/>components on RN primitives + tailwind-variants"]
  U --> SB["apps/storybook<br/>(react-native-web + Vite)"]
  U -. phase 4-7 .-> W["Vite · Next.js · Rsbuild"]
  U -. phase 5 .-> M["Expo (iOS / Android)<br/>NativeWind v5"]
  U -. phase 7 .-> D["Electron · Tauri · Browser extension"]
  P["@nt-ui/platform<br/>one TS API, per-platform impl"] -. phase 6 .-> N["TurboModules (C++/Swift/Kotlin)<br/>Fabric view · Expo module"]
```

| Layer      | How it works                                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tokens     | [W3C DTCG](https://www.designtokens.org/) JSON → Style Dictionary v5 → Tailwind v4 `@theme`, CSS variables for light/dark, typed JS (px numbers for RN). A **WCAG AA contrast test** guards every semantic pair.                                                                                 |
| Styling    | **Web:** Tailwind v4. **Native:** NativeWind v5 / react-native-css ([Expo guide](https://docs.expo.dev/guides/tailwind/)). Both import the same token theme, so `bg-primary` means the same thing everywhere. Platform variants (`web:`, `ios:`, `android:`, `native:`) behave the same on both. |
| Components | Built on `react-native-css/components/*` primitives, so `className` works on native and on the web through react-native-web **without a Babel plugin**. Variants via `tailwind-variants`, text styles flow to labels through `TextClassContext` (RN has no CSS inheritance).                     |
| Theming    | Semantic colors are CSS variables. Web: `data-theme` on `<html>` (or any subtree). Native: `Appearance`. One API: `setColorScheme('dark' \| 'light' \| 'system')`.                                                                                                                               |

## Workspace

```
apps/
  storybook/            Component catalog (react-native-web + Vite), a11y + theme addons
packages/
  tokens/               DTCG source → theme.css, colors.web.css, colors.native.css, index.js/.d.ts
  tailwind-config/      web.css (browsers, Electron, Tauri, extensions) · native.css (NativeWind)
  ui/                   Avatar · Badge · Button · Card · Heading · Input · Label · Separator ·
                        Spinner · Stack · Switch · Text, plus the theme API
tools/
  workspace-tools/      Local Nx plugin: `component` generator
  nx-cache-server/      Zero-dependency self-hosted Nx remote cache (read/write tokens)
docs/                   Remote cache guide, architecture decision records
```

Module boundaries are enforced with Nx tags (`type:app → type:ui → type:tokens`, see
[`eslint.config.mjs`](./eslint.config.mjs)).

## Getting started

Requirements: Node 22+, pnpm 10 (`corepack enable`).

```bash
pnpm install
```

```bash
pnpm storybook        # http://localhost:6006
```

```bash
pnpm check            # lint + typecheck + test + build, all projects
```

```bash
pnpm affected         # only what changed vs main
```

```bash
pnpm g:component Tooltip   # scaffold component + test + story + export
```

```bash
pnpm graph            # interactive project graph
```

## Caching

Every `lint`, `typecheck`, `test`, `build` and `build-storybook` task is cached.

- **Local cache:** on by default in `.nx/cache` (5 GB cap). A full no-op run of the workspace
  takes under a second. CI also persists it with `actions/cache`.
- **Remote cache:** optional. Add it with two environment variables, using Nx Cloud or the bundled
  self-hosted server. See **[docs/remote-cache.md](./docs/remote-cache.md)**.

```bash
# .env (git-ignored), loaded automatically by Nx
NX_SELF_HOSTED_REMOTE_CACHE_SERVER=https://nx-cache.example.com
NX_SELF_HOSTED_REMOTE_CACHE_ACCESS_TOKEN=<read-only token>
```

## Roadmap

| Phase | Scope                                                                                                  | Status |
| ----- | ------------------------------------------------------------------------------------------------------ | ------ |
| 1     | Nx + pnpm foundation, local/remote cache, lint/format, CI                                              | ✅     |
| 2     | Token pipeline, Tailwind/NativeWind presets, light/dark                                                | ✅     |
| 3     | UI kit v1, Storybook, tests, Nx component generator                                                    | ✅     |
| 4     | Web targets: Vite, Next.js (App Router), Rsbuild/Rspack                                                |        |
| 5     | Expo app (New Architecture, expo-router, NativeWind)                                                   |        |
| 6     | Native modules: C++ TurboModule, Swift/Kotlin TurboModule, Fabric view, Expo module; `platform` bridge |        |
| 7     | Electron (IPC), Tauri v2 (Rust commands), browser extension (WXT)                                      |        |
| 8     | E2E (Playwright, Maestro), deployed Storybook, `nx release` publishing                                 |        |

## Decisions

- [ADR 0001: Nx + pnpm (hoisted)](./docs/adr/0001-nx-pnpm-hoisted.md)
- [ADR 0002: React Native primitives as the universal component base](./docs/adr/0002-rn-primitives.md)
- [ADR 0003: Tokens in W3C DTCG with Style Dictionary](./docs/adr/0003-design-tokens.md)
- [ADR 0004: NativeWind v5 + Tailwind v4, and the lightningcss pin](./docs/adr/0004-nativewind-v5.md)

## License

Apache-2.0
