import { Box, Text } from 'ink';
import { useMemo } from 'react';
import { wrapLines } from '../core/output.ts';
import { Pressable, type Point } from './pointer.tsx';
import { useTheme } from './theme.ts';

/** `undefined` follows the newest line; a number pins the first visible row. */
export type Scroll = number | undefined;

export function clampScroll(value: number, total: number, height: number): Scroll {
  const max = Math.max(0, total - height);
  return value >= max ? undefined : Math.max(0, value);
}

interface LogPaneProps {
  rows: readonly string[];
  empty: string;
  width: number;
  height: number;
  scroll: Scroll;
  onScroll: (next: Scroll) => void;
  onScrollBy: (delta: number) => void;
}

/** Scrollable output with a draggable scrollbar. */
export function LogPaneView({
  rows,
  empty,
  width,
  height,
  scroll,
  onScroll,
  onScrollBy,
}: LogPaneProps) {
  const theme = useTheme();
  const max = Math.max(0, rows.length - height);
  const top = Math.min(scroll ?? max, max);
  const thumb = max === 0 ? 0 : Math.max(1, Math.round((height * height) / rows.length));
  const thumbTop = max === 0 ? 0 : Math.round((top / max) * (height - thumb));

  // Keyed by position in the log: rows repeat, so their text is no key.
  const visible = rows.slice(top, top + height).map((row, index) => ({ key: top + index, row }));
  const seek = ({ y }: Point) => {
    const ratio = Math.min(1, Math.max(0, y / Math.max(1, height - 1)));
    onScroll(clampScroll(Math.round(ratio * max), rows.length, height));
  };

  return (
    <Pressable
      id="log"
      width={width}
      height={height}
      onWheel={(direction) => onScrollBy(direction * 3)}
    >
      <Box flexDirection="column" width={width - 1} height={height} overflow="hidden">
        {rows.length === 0 ? <Text color={theme.muted}>{empty}</Text> : null}
        {visible.map(({ key, row }) => (
          <Text key={key} color={theme.text} wrap="truncate-end">
            {row || ' '}
          </Text>
        ))}
      </Box>
      <Pressable
        id="scrollbar"
        aria-hidden
        width={1}
        height={height}
        flexDirection="column"
        onDrag={seek}
      >
        {Array.from({ length: height }, (_, row) => {
          const onThumb = row >= thumbTop && row < thumbTop + thumb;
          return (
            <Text key={row} color={onThumb ? theme.accent : theme.border}>
              {onThumb ? '█' : '│'}
            </Text>
          );
        })}
      </Pressable>
    </Pressable>
  );
}

/** Log lines as screen rows for a pane of the given width. */
export function useLogRows(lines: readonly string[], width: number): string[] {
  return useMemo(() => wrapLines(lines, width), [lines, width]);
}
