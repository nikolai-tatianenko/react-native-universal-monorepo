import { useApp, useInput, useStdout, useWindowSize } from 'ink';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AppSpec } from '../core/catalog.ts';
import { isBuildActive, isRunActive, type Channel, type Manager } from '../core/manager.ts';
import { MOUSE_OFF, MOUSE_ON, type MouseSource } from '../core/mouse.ts';
import { DashboardView, type DashboardActions, type Modal } from './DashboardView.tsx';
import { MESSAGES, type Locale } from './i18n.ts';
import { toShortcut } from './keys.ts';
import { computeLayout } from './layout.ts';
import { clampScroll, useLogRows, type Scroll } from './LogPane.tsx';
import { PointerProvider } from './pointer.tsx';
import { THEMES, ThemeContext, type ThemeName } from './theme.ts';

interface DashboardProps {
  apps: readonly AppSpec[];
  manager: Manager;
  mouse: MouseSource;
  initialLocale: Locale;
  initialTheme: ThemeName;
  openUrl: (url: string) => void;
}

/** Wires the manager, keyboard and mouse to DashboardView. */
export default function Dashboard(props: DashboardProps) {
  const { apps, manager } = props;
  const { exit } = useApp();
  const { stdout } = useStdout();
  const { columns, rows } = useWindowSize();
  const snapshot = useSyncExternalStore(manager.subscribe, manager.getSnapshot);

  const [selected, setSelected] = useState(apps[0]?.id ?? '');
  const [channel, setChannel] = useState<Channel>('run');
  // While reading back, the log is frozen: new lines and trimming must not move it.
  const [pinned, setPinned] = useState<{ top: number; lines: readonly string[] }>();
  const [listWidth, setListWidth] = useState(34);
  const [expanded, setExpanded] = useState(false);
  const [mouse, setMouse] = useState(true);
  const [modal, setModal] = useState<Modal>();
  const [locale, setLocale] = useState(props.initialLocale);
  const [theme, setTheme] = useState(props.initialTheme);
  const [now, setNow] = useState(() => Date.now());

  const active = Object.values(snapshot.apps).some((s) => isRunActive(s) || isBuildActive(s));
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [active]);

  useEffect(() => {
    if (!mouse) return undefined;
    stdout.write(MOUSE_ON);
    return () => {
      stdout.write(MOUSE_OFF);
    };
  }, [mouse, stdout]);

  // Several inputs can arrive before the next render.
  const selection = useRef(selected);
  const app = apps.find((candidate) => candidate.id === selected);
  const state = snapshot.apps[selected];
  const layout = computeLayout(columns, rows, listWidth, expanded);
  const live = state?.logs[channel] ?? [];
  const logRows = useLogRows(pinned?.lines ?? live, layout.logWidth - 1);
  if (!app || !state) return null;

  const setScroll = (next: Scroll | ((top: Scroll) => Scroll)) => {
    setPinned((current) => {
      const top = typeof next === 'function' ? next(current?.top) : next;
      return top === undefined ? undefined : { top, lines: current?.lines ?? live };
    });
  };
  const showLog = (next: Channel) => {
    setChannel(next);
    setScroll(undefined);
  };
  const select = (id: string) => {
    if (id === selection.current) return;
    selection.current = id;
    const next = manager.getSnapshot().apps[id];
    setSelected(id);
    showLog(next && isBuildActive(next) ? 'build' : 'run');
  };
  const close = () => {
    setModal('closing');
    // While the terminal is still raw: later reports would be echoed into the shell.
    stdout.write(MOUSE_OFF);
    void manager.shutdown().finally(() => exit());
  };

  const actions: DashboardActions = {
    select,
    showLog,
    move(direction) {
      const index = apps.findIndex((candidate) => candidate.id === selection.current);
      const next = apps[Math.min(apps.length - 1, Math.max(0, index + direction))];
      if (next) select(next.id);
    },
    toggleRun(id) {
      selection.current = id;
      setSelected(id);
      showLog('run');
      const target = manager.getSnapshot().apps[id];
      void (target && isRunActive(target) ? manager.stop(id) : manager.start(id));
    },
    toggleBuild(id) {
      selection.current = id;
      setSelected(id);
      showLog('build');
      const target = manager.getSnapshot().apps[id];
      if (target && isBuildActive(target)) void manager.cancelBuild(id);
      else manager.build(id);
    },
    restart() {
      if (state.run !== 'running' && state.run !== 'starting') return;
      showLog('run');
      void manager.restart(app.id);
    },
    open() {
      if (app.web && state.url) props.openUrl(state.url);
    },
    buildAll() {
      showLog('build');
      manager.buildAll();
    },
    stopAll: () => void manager.stopAll(),
    scrollTo: setScroll,
    scrollBy(delta) {
      const max = Math.max(0, logRows.length - layout.logHeight);
      setScroll((top) =>
        clampScroll(Math.min(top ?? max, max) + delta, logRows.length, layout.logHeight),
      );
    },
    resize: setListWidth,
    toggleExpanded: () => setExpanded((value) => !value),
    toggleTheme: () => setTheme((value) => (value === 'dark' ? 'light' : 'dark')),
    toggleLanguage: () => setLocale((value) => (value === 'en' ? 'ru' : 'en')),
    help: () => setModal('help'),
    quit: () => (active ? setModal('quit') : close()),
    confirmQuit: close,
    closeModal: () => setModal((current) => (current === 'closing' ? current : undefined)),
  };

  return (
    <ThemeContext value={THEMES[theme]}>
      <PointerProvider source={props.mouse}>
        <Keys
          modal={modal}
          tooSmall={layout.tooSmall}
          actions={actions}
          onKey={(input, key) => {
            if (key.upArrow || input === 'k') actions.move(-1);
            else if (key.downArrow || input === 'j') actions.move(1);
            else if (key.tab) showLog(channel === 'run' ? 'build' : 'run');
            else if (key.pageUp || key.pageDown) {
              actions.scrollBy(key.pageUp ? -layout.logHeight : layout.logHeight);
            } else if (key.home) setScroll(clampScroll(0, logRows.length, layout.logHeight));
            else if (key.end) setScroll(undefined);
            else if (key.escape) {
              setExpanded(false);
              manager.dismiss();
            } else if (input === 'r') actions.toggleRun(selection.current);
            else if (input === 'x') actions.restart();
            else if (input === 'b') actions.toggleBuild(selection.current);
            else if (input === 'B') actions.buildAll();
            else if (input === 'S') actions.stopAll();
            else if (input === 'o') actions.open();
            else if (input === 'l') actions.toggleExpanded();
            else if (input === 'm') setMouse((value) => !value);
            else if (input === '[') setListWidth(layout.listWidth - 2);
            else if (input === ']') setListWidth(layout.listWidth + 2);
            else if (input === 't') actions.toggleTheme();
            else if (input === 'L') actions.toggleLanguage();
            else if (input === '?') actions.help();
          }}
        />
        <DashboardView
          apps={apps}
          app={app}
          snapshot={snapshot}
          layout={layout}
          channel={channel}
          logRows={logRows}
          scroll={pinned?.top}
          expanded={expanded}
          mouse={mouse}
          modal={modal}
          now={now}
          t={MESSAGES[locale]}
          actions={actions}
        />
      </PointerProvider>
    </ThemeContext>
  );
}

interface KeysProps {
  modal: Modal;
  tooSmall: boolean;
  actions: DashboardActions;
  onKey: Parameters<typeof useInput>[0];
}

/** Keyboard routing: quit and dialogs first, then the dashboard's own keys. */
function Keys({ modal, tooSmall, actions, onKey }: KeysProps) {
  useInput((raw, key) => {
    if (modal === 'closing') return;
    const input = toShortcut(raw);
    if (key.ctrl && input === 'c') {
      actions.confirmQuit();
      return;
    }
    // Escape itself is reported with meta set.
    if (key.ctrl || (key.meta && !key.escape)) return;
    // There is no room to draw a confirmation.
    if (tooSmall) {
      if (input === 'q') actions.confirmQuit();
      return;
    }
    if (modal === 'quit' && (key.return || input === 'q' || input === 'y')) {
      actions.confirmQuit();
      return;
    }
    if (modal) {
      if (key.escape || input === 'q' || input === '?' || input === 'n') actions.closeModal();
      return;
    }
    if (input === 'q') {
      actions.quit();
      return;
    }
    onKey(input, key);
  });
  return null;
}
