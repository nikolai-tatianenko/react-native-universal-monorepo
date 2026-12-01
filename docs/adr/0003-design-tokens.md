# ADR 0003: Design tokens in W3C DTCG format, compiled by Style Dictionary

**Status:** accepted

## Decision

- Source of truth: `packages/tokens/src/*.json` in the
  [W3C Design Tokens (DTCG)](https://www.designtokens.org/) format (`$value`, `$type`). This
  format is supported by Figma's variable exports and Tokens Studio.
- Two tiers:
  - **Primitive** tokens (palette, radius, type scale).
  - **Semantic** color tokens (`background`, `primary`, `primary-foreground`, …) per mode
    (light/dark), which reference primitives.
- Style Dictionary v5 resolves references; a small custom build emits:
  - `theme.css`: Tailwind v4 `@theme`. The default palette is replaced (`--color-*: initial`), so
    only design-system colors exist. Semantic colors use `@theme inline` → `var(--uds-*)`.
  - `colors.web.css`: light on `:root`, dark under `prefers-color-scheme` **and** `[data-theme]`.
  - `colors.native.css`: the same values in the shape react-native-css maps to `Appearance`.
  - `index.js` + `index.d.ts`: typed values in px/ms for JS consumers (animations, native props).
- A test enforces **WCAG 2.2 AA (4.5:1)** for every `<role>/<role>-foreground` pair and for body
  text on surfaces in both themes. It caught five failing pairs during development.
