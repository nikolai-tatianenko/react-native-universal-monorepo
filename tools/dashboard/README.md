# Dashboard

```bash
pnpm dash
# Alias: pnpm dashboard
```

Every app on one screen: run, stop, restart, build, open, and read the logs. Works with the mouse
and with the keyboard.

| Mouse                          | Does                                         |
| ------------------------------ | -------------------------------------------- |
| Click a row                    | Select the app                               |
| Click `▶` / `■` / `B` in a row | Run / stop / build without leaving the list  |
| Click a button or tab          | Run the action, switch logs                  |
| Wheel                          | Scroll logs; over the list, change selection |
| Drag the divider or scrollbar  | Resize panels, move through logs             |

| Key                        | Does                                 |
| -------------------------- | ------------------------------------ |
| `↑` `↓` / `j` `k`          | Select                               |
| `r` / `x`                  | Run or stop / restart                |
| `b` / `B`                  | Build or cancel / build all          |
| `S` / `o`                  | Stop all / open in the browser       |
| `Tab` / `l`                | Switch log / expand logs             |
| `PgUp` `PgDn` `Home` `End` | Scroll logs                          |
| `t` / `L`                  | Theme / language (English, Russian)  |
| `m`                        | Release the mouse to select and copy |
| `?` / `q`                  | Help / stop everything and quit      |

Expo iOS needs permission for your terminal to control System Events (macOS Settings › Privacy &
Security › Automation). Without it the app installs, but Expo cannot open it.

`DASH_LANG=ru` and `DASH_THEME=light` override detection. A `!` in a row means a tool is missing;
select the row to see the fix.

Interactive mode needs macOS or Linux, a terminal of at least 60×20, and mouse reporting for mouse control (iTerm2,
Ghostty, WezTerm, kitty, the VS Code terminal).

## Structure

- `src/core`: no UI. The app catalog, task manager, process control and mouse parser.
- `src/ui`: `Dashboard.tsx` connects state and input, `DashboardView.tsx` only renders.

## Read-only snapshots

`pnpm dashboard --once` prints current app processes and default dev ports; `--json` emits the
same data without terminal codes. Redirected output defaults to a snapshot. These modes leave
all apps running. Process detection uses working-directory ownership in this checkout, not
port occupancy alone. macOS needs ps/lsof; unavailable inspection is shown as unknown.
