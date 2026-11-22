import { Box, Text } from 'ink';
import { Fragment } from 'react';
import type { AppSpec } from '../core/catalog.ts';
import { isBuildActive, isRunActive, type AppState } from '../core/manager.ts';
import type { Messages } from './i18n.ts';
import { Pressable } from './pointer.tsx';
import { buildBadge, runBadge } from './status.ts';
import { useTheme } from './theme.ts';

interface AppListProps {
  apps: readonly AppSpec[];
  states: Readonly<Record<string, AppState>>;
  selected: string;
  width: number;
  height: number;
  now: number;
  t: Messages;
  onSelect: (id: string) => void;
  onMove: (direction: 1 | -1) => void;
  onToggleRun: (id: string) => void;
  onToggleBuild: (id: string) => void;
}

/** Left panel: apps by group, each with inline run and build buttons. */
export function AppListView(props: AppListProps) {
  const { apps, states, selected, width, height, now, t } = props;
  const theme = useTheme();

  // Group headers are the first thing to go when the terminal is short.
  const grouped = height >= apps.length + new Set(apps.map((app) => app.group)).size;
  const index = apps.findIndex((app) => app.id === selected);
  const visible = grouped
    ? apps
    : apps
        .slice(Math.max(0, Math.min(index - Math.floor(height / 2), apps.length - height)))
        .slice(0, height);

  return (
    <Pressable
      id="list"
      onWheel={props.onMove}
      flexDirection="column"
      width={width}
      height={height}
    >
      {visible.map((app, position) => {
        const state = states[app.id];
        if (!state) return null;
        const current = app.id === selected;
        const run = runBadge(state.run, now);
        const build = buildBadge(state.build, now);
        const missing = state.runMissing ?? state.buildMissing;
        return (
          <Fragment key={app.id}>
            {grouped && app.group !== visible[position - 1]?.group ? (
              <Text color={theme.muted} bold>{` ${t.groups[app.group]}`}</Text>
            ) : null}
            <Pressable
              id={`app:${app.id}`}
              height={1}
              width={width}
              onPress={() => props.onSelect(app.id)}
              aria-label={`${app.name}. ${t.runStatus}: ${t.run[state.run]}. ${t.buildStatus}: ${t.build[state.build]}`}
              aria-role="listitem"
              aria-state={{ selected: current }}
            >
              {(hovered) => (
                <Box
                  width={width}
                  backgroundColor={
                    current ? theme.selected : hovered ? theme.hover : theme.background
                  }
                >
                  <Text color={theme.accent}>{current ? '▌' : ' '}</Text>
                  <Text color={theme[run.tone]}>{`${run.icon} `}</Text>
                  <Box flexGrow={1} flexShrink={1} overflow="hidden">
                    <Text color={theme.text} bold={current} wrap="truncate-end">
                      {app.name}
                    </Text>
                  </Box>
                  <Text color={theme.warning}>{missing ? '! ' : '  '}</Text>
                  <Text color={theme[build.tone]}>{`${build.icon} `}</Text>
                  <RowButton
                    id={`row-run:${app.id}`}
                    icon={isRunActive(state) ? '■' : '▶'}
                    color={isRunActive(state) ? theme.danger : theme.success}
                    onPress={() => props.onToggleRun(app.id)}
                  />
                  <RowButton
                    id={`row-build:${app.id}`}
                    icon={isBuildActive(state) ? '×' : 'B'}
                    color={theme.accent}
                    onPress={() => props.onToggleBuild(app.id)}
                  />
                </Box>
              )}
            </Pressable>
          </Fragment>
        );
      })}
    </Pressable>
  );
}

interface RowButtonProps {
  id: string;
  icon: string;
  color: string;
  onPress: () => void;
}

function RowButton({ id, icon, color, onPress }: RowButtonProps) {
  const theme = useTheme();
  return (
    <Pressable id={id} width={3} flexShrink={0} onPress={onPress}>
      {(hovered) => (
        <Text
          color={hovered ? theme.background : color}
          {...(hovered && { backgroundColor: color })}
        >
          {` ${icon} `}
        </Text>
      )}
    </Pressable>
  );
}
