import { Box, Text } from 'ink';
import type { ReactNode } from 'react';
import { Pressable, PointerLayer } from './pointer.tsx';
import { useTheme } from './theme.ts';

interface DialogProps {
  title: string;
  columns: number;
  rows: number;
  width: number;
  height: number;
  children: ReactNode;
  /** A click outside the dialog. */
  onDismiss: () => void;
}

/** Centered modal that owns the mouse while it is open. */
export function DialogView({ title, columns, rows, children, onDismiss, ...size }: DialogProps) {
  const theme = useTheme();
  const width = Math.min(size.width, columns);
  const height = Math.min(size.height, rows);
  return (
    <PointerLayer>
      <Pressable
        id="dialog-backdrop"
        position="absolute"
        width={columns}
        height={rows}
        alignItems="center"
        justifyContent="center"
        onPress={onDismiss}
      >
        {/* Swallows clicks, so only the backdrop dismisses. */}
        <Pressable
          id="dialog"
          width={width}
          height={height}
          flexDirection="column"
          paddingX={1}
          overflow="hidden"
          borderStyle="round"
          borderColor={theme.accent}
          borderBackgroundColor={theme.surface}
          backgroundColor={theme.surface}
          onPress={() => undefined}
        >
          <Box flexShrink={0}>
            <Text bold color={theme.accent}>
              {title}
            </Text>
          </Box>
          {children}
        </Pressable>
      </Pressable>
    </PointerLayer>
  );
}
