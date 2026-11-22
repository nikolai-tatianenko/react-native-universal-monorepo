import { Text } from 'ink';
import { Pressable } from './pointer.tsx';
import { useTheme, type Theme } from './theme.ts';

interface ButtonProps {
  /** Stable identifier for hit testing and tests. */
  id: string;
  label: string;
  onPress: () => void;
  tone?: keyof Theme;
  disabled?: boolean;
}

/** A one-row button with hover and disabled states. */
export function Button({ id, label, onPress, tone = 'text', disabled = false }: ButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      id={id}
      flexShrink={0}
      onPress={disabled ? undefined : onPress}
      aria-role="button"
      aria-label={label}
      aria-state={{ disabled }}
    >
      {(hovered) => {
        const active = hovered && !disabled;
        return (
          <Text
            wrap="truncate-end"
            bold={!disabled}
            color={disabled ? theme.muted : active ? theme.background : theme[tone]}
            backgroundColor={active ? theme[tone] : theme.surface}
          >
            {` ${label} `}
          </Text>
        );
      }}
    </Pressable>
  );
}
