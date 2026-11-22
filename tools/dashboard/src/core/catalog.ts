export type Group = 'web' | 'mobile' | 'desktop' | 'extension';
export type Requirement = 'electron' | 'cargo' | 'xcode' | 'android';

/** One row of the dashboard: something that can be run and built through Nx. */
export interface AppSpec {
  id: string;
  name: string;
  group: Group;
  /** Nx `project:target` that runs the app. */
  run: string;
  /** Nx `project:target` that builds it. */
  build: string;
  /** Port the app cannot move away from; checked before it starts. */
  port?: number;
  /** The URL the app prints is a page worth opening in a browser. */
  web?: boolean;
  /** Output that means "up", for apps where a URL alone does not. */
  ready?: RegExp;
  runNeeds?: Requirement;
  buildNeeds?: Requirement;
  /** Run and build write to the same directories, so they cannot overlap. */
  exclusive?: boolean;
}

// Printed by `expo run:*` once the app is open; "Opening on" comes before that can fail.
const EXPO_OPENED = /› Logs for your project will appear below/;

export const APPS: readonly AppSpec[] = [
  {
    id: 'vite',
    name: 'Vite',
    group: 'web',
    run: 'web-vite:dev',
    build: 'web-vite:build',
    web: true,
  },
  {
    id: 'next',
    name: 'Next.js',
    group: 'web',
    run: 'web-next:dev',
    build: 'web-next:build',
    port: 3000,
    web: true,
    // A cached build replaces all of .next, dev output included.
    exclusive: true,
  },
  {
    id: 'rsbuild',
    name: 'Rsbuild',
    group: 'web',
    run: 'web-rsbuild:dev',
    build: 'web-rsbuild:build',
    web: true,
  },
  {
    id: 'storybook',
    name: 'Storybook',
    group: 'web',
    run: 'storybook:dev',
    build: 'storybook:build-storybook',
    port: 6006,
    web: true,
  },
  {
    id: 'expo-web',
    name: 'Expo web',
    group: 'mobile',
    run: 'mobile:web',
    build: 'mobile:export',
    port: 8081,
    web: true,
  },
  {
    id: 'ios',
    name: 'Expo iOS',
    group: 'mobile',
    run: 'mobile:ios',
    build: 'mobile:build-ios',
    port: 8081,
    ready: EXPO_OPENED,
    runNeeds: 'xcode',
    buildNeeds: 'xcode',
    exclusive: true,
  },
  {
    id: 'android',
    name: 'Expo Android',
    group: 'mobile',
    run: 'mobile:android',
    build: 'mobile:build-android',
    port: 8081,
    ready: EXPO_OPENED,
    runNeeds: 'android',
    buildNeeds: 'android',
    exclusive: true,
  },
  {
    id: 'electron',
    name: 'Electron',
    group: 'desktop',
    run: 'desktop-electron:dev',
    build: 'desktop-electron:build',
    ready: /start(?:ing)? electron app/i,
    runNeeds: 'electron',
    exclusive: true,
  },
  {
    id: 'tauri',
    name: 'Tauri',
    group: 'desktop',
    run: 'desktop-tauri:app:dev',
    build: 'desktop-tauri:app:build',
    port: 1420,
    ready: /Running `.*target/,
    runNeeds: 'cargo',
    buildNeeds: 'cargo',
    exclusive: true,
  },
  {
    id: 'extension',
    name: 'Extension',
    group: 'extension',
    run: 'extension:dev',
    build: 'extension:build',
    ready: /Opened browser|Load "?\S*chrome-mv3/,
    // A cached build replaces all of .output, dev output included.
    exclusive: true,
  },
];
