# Package-age remediation

User approved compatible downgrades on 2026-11-21. Baseline audit: 2026-11-21T17:24:01.262Z. Final audit: 2026-11-21T17:40:16.610Z. The final lockfile has 1757 registry versions; 0 violate the seven-day rule. No minimumReleaseAgeExclude entries. Existing is-arrayish 0.2.1 remains; an additional mature 0.3.4 variant is required by simple-swizzle 0.2.4 (^0.3.1) in the restored peer dependency tree. It is not an upgrade of the retained 0.2.1 consumer. No unrelated direct dependency was upgraded.

## Locked versions removed or replaced

| Package                                 | Previous version | Published (UTC)          | Replacement               | Published (UTC)          |
| --------------------------------------- | ---------------- | ------------------------ | ------------------------- | ------------------------ |
| @expo/cli                               | 58.1.21          | 2026-11-17T12:04:03.213Z | 58.1.20                   | 2026-11-11T14:19:15.596Z |
| @expo/metro-config                      | 58.0.23          | 2026-11-17T12:03:18.722Z | 58.0.22                   | 2026-11-11T13:29:20.397Z |
| @expo/router-server                     | 58.0.23          | 2026-11-17T11:59:29.488Z | 58.0.22                   | 2026-11-11T14:19:06.609Z |
| @hono/node-server                       | 2.1.9            | 2026-11-17T08:20:25.221Z | 2.1.8                     | 2026-11-12T12:42:49.377Z |
| @isaacs/nonrecursive-glob-match         | 1.1.0            | 2026-11-05T21:38:25.286Z | Removed unused dependency | —                        |
| @noxcturnal/noxcturnal-darwin-arm64     | 0.1.14           | 2026-11-16T13:09:12.053Z | 0.1.13                    | 2026-11-12T18:14:45.159Z |
| @noxcturnal/noxcturnal-darwin-x64       | 0.1.14           | 2026-11-16T13:10:32.834Z | 0.1.13                    | 2026-11-12T18:14:44.669Z |
| @noxcturnal/noxcturnal-linux-arm64-gnu  | 0.1.14           | 2026-11-16T13:09:11.985Z | 0.1.13                    | 2026-11-12T18:16:15.060Z |
| @noxcturnal/noxcturnal-linux-arm64-musl | 0.1.14           | 2026-11-16T13:09:11.299Z | 0.1.13                    | 2026-11-12T18:17:16.210Z |
| @noxcturnal/noxcturnal-linux-x64-gnu    | 0.1.14           | 2026-11-16T13:09:13.037Z | 0.1.13                    | 2026-11-12T18:14:44.872Z |
| @noxcturnal/noxcturnal-linux-x64-musl   | 0.1.14           | 2026-11-16T13:09:32.716Z | 0.1.13                    | 2026-11-12T18:15:17.520Z |
| @noxcturnal/noxcturnal-win32-arm64-msvc | 0.1.14           | 2026-11-16T13:10:02.018Z | 0.1.13                    | 2026-11-12T18:15:17.948Z |
| @noxcturnal/noxcturnal-win32-x64-msvc   | 0.1.14           | 2026-11-16T13:09:13.174Z | 0.1.13                    | 2026-11-12T18:14:46.222Z |
| @rsbuild/core                           | 2.3.3            | 2026-11-17T09:48:30.845Z | 2.3.2                     | 2026-11-10T13:59:45.678Z |
| @rspack/binding-darwin-arm64            | 2.3.3            | 2026-11-17T08:22:59.877Z | 2.3.2                     | 2026-11-10T11:33:09.484Z |
| @rspack/binding-darwin-x64              | 2.3.3            | 2026-11-17T08:23:06.535Z | 2.3.2                     | 2026-11-10T11:35:30.012Z |
| @rspack/binding-linux-arm64-gnu         | 2.3.3            | 2026-11-17T08:23:12.868Z | 2.3.2                     | 2026-11-10T11:32:39.281Z |
| @rspack/binding-linux-arm64-musl        | 2.3.3            | 2026-11-17T08:25:23.882Z | 2.3.2                     | 2026-11-10T11:32:51.192Z |
| @rspack/binding-linux-ppc64-gnu         | 2.3.3            | 2026-11-17T08:24:20.808Z | 2.3.2                     | 2026-11-10T11:36:02.488Z |
| @rspack/binding-linux-riscv64-gnu       | 2.3.3            | 2026-11-17T08:23:40.248Z | 2.3.2                     | 2026-11-10T11:33:09.222Z |
| @rspack/binding-linux-riscv64-musl      | 2.3.3            | 2026-11-17T08:23:47.366Z | 2.3.2                     | 2026-11-10T11:33:22.602Z |
| @rspack/binding-linux-s390x-gnu         | 2.3.3            | 2026-11-17T08:23:52.323Z | 2.3.2                     | 2026-11-10T11:33:32.513Z |
| @rspack/binding-linux-x64-gnu           | 2.3.3            | 2026-11-17T08:23:58.040Z | 2.3.2                     | 2026-11-10T11:33:41.642Z |
| @rspack/binding-linux-x64-musl          | 2.3.3            | 2026-11-17T08:24:11.001Z | 2.3.2                     | 2026-11-10T11:34:24.700Z |
| @rspack/binding-wasm32-wasi             | 2.3.3            | 2026-11-17T08:24:14.034Z | 2.3.2                     | 2026-11-10T11:34:27.336Z |
| @rspack/binding-win32-arm64-msvc        | 2.3.3            | 2026-11-17T08:24:22.392Z | 2.3.2                     | 2026-11-10T11:34:05.538Z |
| @rspack/binding-win32-ia32-msvc         | 2.3.3            | 2026-11-17T08:24:27.883Z | 2.3.2                     | 2026-11-10T11:34:17.423Z |
| @rspack/binding-win32-x64-msvc          | 2.3.3            | 2026-11-17T08:24:36.411Z | 2.3.2                     | 2026-11-10T11:34:56.605Z |
| @rspack/binding                         | 2.3.3            | 2026-11-17T08:25:45.919Z | 2.3.2                     | 2026-11-10T11:34:38.060Z |
| @rspack/core                            | 2.3.3            | 2026-11-17T08:25:23.382Z | 2.3.2                     | 2026-11-10T11:34:45.955Z |
| @tauri-apps/cli-darwin-arm64            | 2.12.6           | 2026-11-18T16:39:24.604Z | 2.12.4                    | 2026-10-21T12:19:58.599Z |
| @tauri-apps/cli-darwin-x64              | 2.12.6           | 2026-11-18T16:39:17.095Z | 2.12.4                    | 2026-10-21T12:24:03.348Z |
| @tauri-apps/cli-linux-arm-gnueabihf     | 2.12.6           | 2026-11-18T16:39:26.885Z | 2.12.4                    | 2026-10-21T12:20:04.664Z |
| @tauri-apps/cli-linux-arm64-gnu         | 2.12.6           | 2026-11-18T16:39:07.947Z | 2.12.4                    | 2026-10-21T12:24:45.734Z |
| @tauri-apps/cli-linux-arm64-musl        | 2.12.6           | 2026-11-18T16:38:16.041Z | 2.12.4                    | 2026-10-21T12:20:05.922Z |
| @tauri-apps/cli-linux-riscv64-gnu       | 2.12.6           | 2026-11-18T16:39:20.661Z | 2.12.4                    | 2026-10-21T12:20:03.388Z |
| @tauri-apps/cli-linux-x64-gnu           | 2.12.6           | 2026-11-18T16:37:57.014Z | 2.12.4                    | 2026-10-21T12:18:50.744Z |
| @tauri-apps/cli-linux-x64-musl          | 2.12.6           | 2026-11-18T16:41:09.571Z | 2.12.4                    | 2026-10-21T12:20:34.565Z |
| @tauri-apps/cli-win32-arm64-msvc        | 2.12.6           | 2026-11-18T16:39:11.355Z | 2.12.4                    | 2026-10-21T12:20:43.251Z |
| @tauri-apps/cli-win32-ia32-msvc         | 2.12.6           | 2026-11-18T16:41:33.215Z | 2.12.4                    | 2026-10-21T12:23:25.864Z |
| @tauri-apps/cli-win32-x64-msvc          | 2.12.6           | 2026-11-18T16:39:08.284Z | 2.12.4                    | 2026-10-21T12:19:18.441Z |
| @tauri-apps/cli                         | 2.12.6           | 2026-11-18T16:39:45.986Z | 2.12.4                    | 2026-10-21T12:20:52.691Z |
| @testing-library/user-event             | 14.6.12          | 2026-11-16T02:31:48.155Z | 14.6.10                   | 2026-11-12T04:41:23.349Z |
| @tybys/wasm-util                        | 0.10.5           | 2026-11-16T07:34:12.094Z | 0.10.4                    | 2026-09-13T08:00:13.464Z |
| @typescript-eslint/eslint-plugin        | 8.73.0           | 2026-11-16T17:07:51.653Z | 8.72.2                    | 2026-11-09T17:06:33.915Z |
| @typescript-eslint/parser               | 8.73.0           | 2026-11-16T17:08:01.784Z | 8.72.2                    | 2026-11-09T17:06:15.865Z |
| @typescript-eslint/project-service      | 8.73.0           | 2026-11-16T17:05:48.422Z | 8.72.2                    | 2026-11-09T17:06:16.371Z |
| @typescript-eslint/scope-manager        | 8.73.0           | 2026-11-16T17:08:56.126Z | 8.72.2                    | 2026-11-09T17:06:28.379Z |
| @typescript-eslint/tsconfig-utils       | 8.73.0           | 2026-11-16T17:06:31.812Z | 8.72.2                    | 2026-11-09T17:05:47.482Z |
| @typescript-eslint/type-utils           | 8.73.0           | 2026-11-16T17:07:39.348Z | 8.72.2                    | 2026-11-09T17:06:01.890Z |
| @typescript-eslint/types                | 8.73.0           | 2026-11-16T17:14:45.535Z | 8.72.2                    | 2026-11-09T17:08:40.810Z |
| @typescript-eslint/typescript-estree    | 8.73.0           | 2026-11-16T17:06:48.419Z | 8.72.2                    | 2026-11-09T17:06:01.455Z |
| @typescript-eslint/utils                | 8.73.0           | 2026-11-16T17:06:09.621Z | 8.72.2                    | 2026-11-09T17:06:13.865Z |
| @typescript-eslint/visitor-keys         | 8.73.0           | 2026-11-16T17:05:49.224Z | 8.72.2                    | 2026-11-09T17:05:34.549Z |
| axe-core                                | 4.14.1           | 2026-11-16T11:56:28.504Z | 4.14.0                    | 2026-10-05T17:43:36.099Z |
| babel-preset-expo                       | 58.0.26          | 2026-11-17T12:00:55.891Z | 58.0.25                   | 2026-11-11T10:22:39.846Z |
| baseline-browser-mapping                | 2.11.38          | 2026-11-16T23:19:38.618Z | 2.11.37                   | 2026-11-12T21:26:11.568Z |
| browserslist                            | 4.29.6           | 2026-11-16T17:33:27.667Z | 4.29.5                    | 2026-10-26T18:51:08.696Z |
| csstype                                 | 3.2.4            | 2026-11-17T09:43:05.615Z | 3.2.3                     | 2025-11-17T11:42:27.045Z |
| electron-to-chromium                    | 1.5.490          | 2026-11-18T11:04:09.447Z | 1.5.485                   | 2026-11-13T03:04:04.038Z |
| electron                                | 45.3.4           | 2026-11-17T19:08:22.206Z | 45.3.2                    | 2026-11-13T13:26:20.787Z |
| es-module-lexer                         | 3.0.5            | 2026-11-16T07:30:02.232Z | 3.0.4                     | 2026-10-15T04:35:33.820Z |
| expo-dev-client                         | 58.0.21          | 2026-11-17T12:03:11.102Z | 58.0.20                   | 2026-11-12T16:41:38.787Z |
| expo-dev-launcher                       | 58.0.21          | 2026-11-17T11:59:53.326Z | 58.0.20                   | 2026-11-12T16:40:05.395Z |
| expo-file-system                        | 58.0.14          | 2026-11-17T12:00:44.652Z | 58.0.13                   | 2026-10-28T15:39:27.892Z |
| expo-router                             | 58.0.32          | 2026-11-17T12:04:22.925Z | 58.0.31                   | 2026-11-11T14:21:32.697Z |
| expo                                    | 58.0.26          | 2026-11-17T12:01:34.759Z | 58.0.25                   | 2026-11-12T16:40:10.374Z |
| express-rate-limit                      | 8.7.5            | 2026-11-18T23:02:52.085Z | 8.7.4                     | 2026-11-09T21:18:58.188Z |
| filesize                                | 11.0.35          | 2026-11-18T12:13:39.611Z | 11.0.32                   | 2026-11-13T13:31:35.388Z |
| hono                                    | 4.13.19          | 2026-11-16T12:57:55.953Z | 4.13.18                   | 2026-11-11T08:54:02.195Z |
| ignore                                  | 7.0.16           | 2026-11-17T05:56:55.170Z | 7.0.14                    | 2026-10-23T23:24:50.714Z |
| jose                                    | 6.2.18           | 2026-11-18T21:41:11.792Z | 6.2.17                    | 2026-11-09T18:41:21.700Z |
| lightningcss-android-arm64              | 1.33.0           | 2026-07-20T05:10:36.404Z | Removed unused dependency | —                        |
| lightningcss-darwin-arm64               | 1.33.0           | 2026-07-20T05:10:38.380Z | 1.30.1                    | 2025-05-14T03:38:28.329Z |
| lightningcss-darwin-x64                 | 1.33.0           | 2026-07-20T05:10:40.758Z | 1.30.1                    | 2025-05-14T03:38:31.910Z |
| lightningcss-freebsd-x64                | 1.33.0           | 2026-07-20T05:10:43.067Z | 1.30.1                    | 2025-05-14T03:38:35.485Z |
| lightningcss-linux-arm-gnueabihf        | 1.33.0           | 2026-07-20T05:10:45.198Z | 1.30.1                    | 2025-05-14T03:38:38.467Z |
| lightningcss-linux-arm64-gnu            | 1.33.0           | 2026-07-20T05:10:47.355Z | 1.30.1                    | 2025-05-14T03:38:41.462Z |
| lightningcss-linux-arm64-musl           | 1.33.0           | 2026-07-20T05:10:49.830Z | 1.30.1                    | 2025-05-14T03:38:44.355Z |
| lightningcss-linux-x64-gnu              | 1.33.0           | 2026-07-20T05:10:52.507Z | 1.30.1                    | 2025-05-14T03:38:48.715Z |
| lightningcss-linux-x64-musl             | 1.33.0           | 2026-07-20T05:10:54.935Z | 1.30.1                    | 2025-05-14T03:38:51.591Z |
| lightningcss-win32-arm64-msvc           | 1.33.0           | 2026-07-20T05:10:57.219Z | 1.30.1                    | 2025-05-14T03:38:54.567Z |
| lightningcss-win32-x64-msvc             | 1.33.0           | 2026-07-20T05:10:59.727Z | 1.30.1                    | 2025-05-14T03:38:57.375Z |
| lightningcss                            | 1.33.0           | 2026-07-20T05:11:09.509Z | 1.30.1                    | 2025-05-14T03:39:08.694Z |
| lint-staged                             | 17.6.1           | 2026-11-15T17:55:25.909Z | 17.6.0                    | 2026-09-26T06:01:39.503Z |
| minimatch                               | 11.0.9           | 2026-11-16T21:52:08.927Z | Removed unused dependency | —                        |
| node-releases                           | 2.0.65           | 2026-11-17T11:41:31.931Z | 2.0.64                    | 2026-11-13T10:50:14.186Z |
| noxcturnal                              | 0.1.14           | 2026-11-16T13:09:38.712Z | 0.1.13                    | 2026-11-12T18:14:48.555Z |
| puppeteer-core                          | 25.18.1          | 2026-11-17T16:28:28.329Z | 25.17.0                   | 2026-11-10T14:07:45.459Z |
| react-native-drawer-layout              | 4.2.13           | 2026-11-15T15:57:58.307Z | 4.2.12                    | 2026-10-13T22:23:54.838Z |
| react-native-gesture-handler            | 3.5.0            | 2026-11-05T14:52:25.613Z | 3.3.0                     | 2026-09-11T10:48:20.163Z |
| react                                   | 19.3.1           | 2026-10-14T16:47:15.290Z | 19.3.0                    | 2026-09-09T17:21:30.071Z |
| router                                  | 2.3.0            | 2026-11-17T08:30:10.581Z | 2.2.0                     | 2025-03-27T00:38:18.615Z |
| source-map-js                           | 1.2.3            | 2026-11-18T19:36:48.278Z | 1.2.2                     | 2026-09-30T14:08:09.382Z |
| string-argv                             | 0.4.0            | 2026-09-29T01:32:50.877Z | 0.3.2                     | 2023-05-01T16:52:56.485Z |
| tldts-core                              | 7.5.4            | 2026-11-15T08:57:26.016Z | 7.5.2                     | 2026-11-13T12:38:12.077Z |
| tldts-icann                             | 7.5.4            | 2026-11-15T08:57:38.400Z | 7.5.2                     | 2026-11-13T12:40:52.460Z |
| tldts                                   | 7.5.4            | 2026-11-15T09:00:35.737Z | 7.5.2                     | 2026-11-13T12:38:49.569Z |
| typed-query-selector                    | 2.12.4           | 2026-11-16T02:32:18.051Z | 2.12.3                    | 2026-09-29T06:40:49.585Z |
| typescript-eslint                       | 8.73.0           | 2026-11-16T17:07:26.146Z | 8.72.2                    | 2026-11-09T17:08:00.049Z |
| update-browserslist-db                  | 1.4.0            | 2026-11-16T17:27:45.593Z | 1.3.4                     | 2026-10-07T20:28:48.154Z |

## Compatibility and peer ownership

Expo remains SDK 58 (58.0.25). React and React DOM resolve only to 19.3.0; React Native stays 0.88.1; lightningcss resolves only to 1.30.1. Gesture Handler was previously auto-installed as 3.5.0, outside SDK 58's ~3.3.0 range, and is now explicitly installed through Expo CLI as ~3.3.0. `pnpm check:compatibility` checks every bundled mobile dependency and the singleton version constraints.

Automatic latest peer installation is disabled. Required peers are explicitly owned by the root tooling, the native module dev environment, and the mobile app. This prevents optional Expo peers from pulling a too-new SDK/router patch. Missing Metro, gesture and Electron builder peers discovered after disabling automatic selection were explicitly restored with the supported versions. The temporary transitive overrides were removed; only the existing lightningcss override remains.

The inherited @eslint/js 10 / ESLint 9 peer warning predates this remediation; no ESLint major upgrade or rule weakening is included.

## Rollback

Revert the remediation commit and install its previous lockfile. This restores the old package-age and SDK-peer violations too; keep those reported rather than marking the reverted baseline compliant.
