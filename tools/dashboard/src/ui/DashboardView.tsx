import { Box, Text } from 'ink';
import type { AppSpec } from '../core/catalog.ts';
import { isBuildActive, isRunActive, type Channel, type Snapshot } from '../core/manager.ts';
import { AppListView } from './AppList.tsx';
import { Button } from './Button.tsx';
import { DialogView } from './Dialog.tsx';
import type { Messages } from './i18n.ts';
import type { Layout } from './layout.ts';
import { LogPaneView, type Scroll } from './LogPane.tsx';
import { Pressable } from './pointer.tsx';
import { buildBadge, buildTime, duration, runBadge } from './status.ts';
import { useTheme } from './theme.ts';

export type Modal = 'help' | 'quit' | 'closing' | undefined;

export interface DashboardActions {
  select: (id: string) => void;
  move: (direction: 1 | -1) => void;
  toggleRun: (id: string) => void;
  toggleBuild: (id: string) => void;
  restart: () => void;
  open: () => void;
  buildAll: () => void;
  stopAll: () => void;
  showLog: (channel: Channel) => void;
  scrollTo: (next: Scroll) => void;
  scrollBy: (delta: number) => void;
  resize: (listWidth: number) => void;
  toggleExpanded: () => void;
  toggleTheme: () => void;
  toggleLanguage: () => void;
  help: () => void;
  quit: () => void;
  confirmQuit: () => void;
  closeModal: () => void;
}

export interface DashboardViewProps {
  apps: readonly AppSpec[];
  app: AppSpec;
  snapshot: Snapshot;
  layout: Layout;
  channel: Channel;
  logRows: readonly string[];
  scroll: Scroll;
  expanded: boolean;
  mouse: boolean;
  modal: Modal;
  now: number;
  t: Messages;
  actions: DashboardActions;
}

/** The whole screen. Pure presentation: state and behaviour live in Dashboard. */
export function DashboardView(props: DashboardViewProps) {
  const { apps, app, snapshot, layout, channel, modal, now, t, actions } = props;
  const theme = useTheme();
  const { columns, rows } = layout;
  const state = snapshot.apps[app.id];
  if (!state) return null;

  if (layout.tooSmall) {
    return (
      <Box width={columns} height={rows}>
        <Text color={theme.warning}>{modal === 'closing' ? t.stopping : t.tooSmall}</Text>
      </Box>
    );
  }

  const all = Object.values(snapshot.apps);
  const running = all.filter(isRunActive).length;
  const building = all.filter(isBuildActive).length;
  const run = runBadge(state.run, now);
  const build = buildBadge(state.build, now);
  const uptime = state.runSince === undefined ? '' : duration(now - state.runSince);
  const missing = state.runMissing ?? state.buildMissing;
  const { notice } = snapshot;
  const message = notice ? t.notice(notice) : props.mouse ? undefined : t.selecting;

  return (
    <Box width={columns} height={rows} flexDirection="column" backgroundColor={theme.background}>
      <Box width={columns} height={1} gap={1} backgroundColor={theme.surface}>
        <Box flexGrow={1} flexShrink={1} overflow="hidden">
          <Text wrap="truncate-end">
            <Text bold color={theme.accent}>
              {' ◆ universal-ds '}
            </Text>
            <Text color={theme.muted}>{`${t.title}  `}</Text>
            <Text color={theme.success}>{`● ${String(running)} ${t.running}  `}</Text>
            <Text color={theme.warning}>{`${String(building)} ${t.building}`}</Text>
          </Text>
        </Box>
        <Button id="build-all" label={t.action.buildAll} tone="accent" onPress={actions.buildAll} />
        <Button
          id="stop-all"
          label={t.action.stopAll}
          tone="danger"
          disabled={running + building === 0}
          onPress={actions.stopAll}
        />
        <Button id="theme" label="◐" onPress={actions.toggleTheme} />
        <Button id="language" label={t.language} onPress={actions.toggleLanguage} />
        <Button id="help" label="?" onPress={actions.help} />
        <Button id="quit" label="×" tone="danger" onPress={actions.quit} />
      </Box>

      <Box height={layout.bodyHeight}>
        {props.expanded ? null : (
          <>
            <AppListView
              apps={apps}
              states={snapshot.apps}
              selected={app.id}
              width={layout.listWidth}
              height={layout.bodyHeight}
              now={now}
              t={t}
              onSelect={actions.select}
              onMove={actions.move}
              onToggleRun={actions.toggleRun}
              onToggleBuild={actions.toggleBuild}
            />
            <Pressable
              id="divider"
              aria-hidden
              width={1}
              height={layout.bodyHeight}
              flexDirection="column"
              onDrag={({ x }) => actions.resize(layout.listWidth + x)}
            >
              {(hovered) =>
                Array.from({ length: layout.bodyHeight }, (_, row) => (
                  <Text key={row} color={hovered ? theme.accent : theme.border}>
                    {hovered ? '┃' : '│'}
                  </Text>
                ))
              }
            </Pressable>
          </>
        )}

        <Box flexDirection="column" width={layout.detailWidth} paddingX={1}>
          <Box height={1} gap={1} overflow="hidden">
            <Text bold color={theme.text}>
              {app.name}
            </Text>
            <Text color={theme.muted} wrap="truncate-end">
              {state.url ?? app.run}
            </Text>
          </Box>
          <Box height={1} overflow="hidden">
            <Text wrap="truncate-end">
              <Text color={theme.muted}>{`${t.runStatus}: `}</Text>
              <Text color={theme[run.tone]}>{`${run.icon} ${t.run[state.run]} ${uptime}   `}</Text>
              <Text color={theme.muted}>{`${t.buildStatus}: `}</Text>
              <Text color={theme[build.tone]}>
                {`${build.icon} ${t.build[state.build]} ${buildTime(state, now)}`}
              </Text>
            </Text>
          </Box>
          <Box height={1} overflow="hidden">
            <Text color={theme.warning} wrap="truncate-end">
              {missing ? `! ${t.needs[missing]}` : ' '}
            </Text>
          </Box>
          <Box height={1} gap={1} overflow="hidden">
            <Button
              id="toggle-run"
              label={isRunActive(state) ? t.action.stop : t.action.start}
              tone={isRunActive(state) ? 'danger' : 'success'}
              disabled={state.run === 'stopping'}
              onPress={() => actions.toggleRun(app.id)}
            />
            <Button
              id="toggle-build"
              label={isBuildActive(state) ? t.action.cancel : t.action.build}
              tone="accent"
              onPress={() => actions.toggleBuild(app.id)}
            />
            <Button
              id="restart"
              label={t.action.restart}
              disabled={state.run !== 'running' && state.run !== 'starting'}
              onPress={actions.restart}
            />
            {app.web ? (
              <Button
                id="open"
                label={t.action.open}
                disabled={!state.url}
                onPress={actions.open}
              />
            ) : null}
          </Box>
          <Box height={1} />
          <Box height={1} gap={1} overflow="hidden">
            {(['run', 'build'] as const).map((tab) => (
              <Button
                key={tab}
                id={`tab:${tab}`}
                label={`${tab === channel ? '▸ ' : ''}${tab === 'run' ? t.runLog : t.buildLog}`}
                tone={tab === channel ? 'accent' : 'muted'}
                onPress={() => actions.showLog(tab)}
              />
            ))}
            <Button
              id="expand"
              label={props.expanded ? t.collapse : t.expand}
              onPress={actions.toggleExpanded}
            />
            {props.scroll === undefined ? null : (
              <Button
                id="follow"
                label={t.follow}
                tone="warning"
                onPress={() => actions.scrollTo(undefined)}
              />
            )}
          </Box>
          <LogPaneView
            rows={props.logRows}
            empty={channel === 'run' ? t.emptyRun : t.emptyBuild}
            width={layout.logWidth}
            height={layout.logHeight}
            scroll={props.scroll}
            onScroll={actions.scrollTo}
            onScrollBy={actions.scrollBy}
          />
        </Box>
      </Box>

      <Box width={columns} height={1} paddingX={1} backgroundColor={theme.surface}>
        <Text color={message ? theme.warning : theme.muted} wrap="truncate-end">
          {message ?? t.footer}
        </Text>
      </Box>

      {modal === 'help' ? (
        <DialogView
          title={t.helpTitle}
          columns={columns}
          rows={rows}
          width={72}
          height={t.help.length + 5}
          onDismiss={actions.closeModal}
        >
          {t.help.map((line) => (
            <Text key={line} color={theme.text} wrap="truncate-end">
              {line}
            </Text>
          ))}
          <Box marginTop={1}>
            <Button
              id="dialog-back"
              label={t.action.back}
              tone="accent"
              onPress={actions.closeModal}
            />
          </Box>
        </DialogView>
      ) : null}
      {modal === 'quit' || modal === 'closing' ? (
        <DialogView
          title={modal === 'quit' ? t.quitTitle : t.stopping}
          columns={columns}
          rows={rows}
          width={46}
          height={5}
          onDismiss={actions.closeModal}
        >
          {modal === 'quit' ? (
            <Box marginTop={1} gap={1}>
              <Button
                id="confirm-quit"
                label={t.action.quit}
                tone="danger"
                onPress={actions.confirmQuit}
              />
              <Button id="dialog-back" label={t.action.back} onPress={actions.closeModal} />
            </Box>
          ) : null}
        </DialogView>
      ) : null}
    </Box>
  );
}
