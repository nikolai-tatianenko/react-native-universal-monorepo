# @universal-ds/ui

Universal React components for iOS, Android (React Native) and the web (react-native-web), styled
with Tailwind classes through [react-native-css](https://github.com/nativewind/react-native-css)
(NativeWind v5).

## Install

```sh
pnpm add @universal-ds/ui @universal-ds/tailwind-config react-native-css react-native-safe-area-context
# web: react-dom react-native-web tailwindcss (+ your bundler's Tailwind plugin)
```

Peer dependencies: `react >= 19`, `react-native >= 0.81`, `react-native-css >= 3.1.0-rc.1`,
`react-native-safe-area-context >= 5` (required: the native build imports it so toasts clear the
notch and home indicator; wrap the app in its `<SafeAreaProvider>`).

## Use

```css
/* your global stylesheet */
@import '@universal-ds/tailwind-config/web.css'; /* native: @universal-ds/tailwind-config/native.css */
@import '@universal-ds/ui/styles.css'; /* registers the component classes with Tailwind */
```

```tsx
import { Button } from '@universal-ds/ui';

export const Save = () => <Button onPress={save}>Save</Button>;
```

## Bundler setup (web)

The package ships ESM `.js` + `.d.ts` in `dist/`, one file per source file. Modules with platform
variants are kept as separate files (`color-scheme.js` for the web, `color-scheme.native.js` for
React Native) and imported without an extension, so your bundler picks the variant: Metro does
this out of the box. A web bundler needs the usual react-native-web setup. With Vite:

```ts
// vite.config.ts
const extensions = ['.web.tsx', '.web.ts', '.web.js', '.tsx', '.ts', '.mjs', '.js', '.json'];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
    extensions,
  },
  define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
  optimizeDeps: { rolldownOptions: { resolve: { extensions } } },
});
```

## License

Apache-2.0
