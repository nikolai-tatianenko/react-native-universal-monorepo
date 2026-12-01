import { useState } from 'react';
import {
  Button,
  HStack,
  getColorSchemePreference,
  setColorScheme,
  type ColorSchemePreference,
} from '@universal-ds/ui';

const OPTIONS: { value: ColorSchemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Auto' },
];

/** Segmented light / dark / system switch backed by the cross-platform theme API. */
export function ThemeToggle() {
  const [preference, setPreference] = useState(getColorSchemePreference);
  return (
    <HStack gap={1} role="radiogroup" aria-label="Color scheme" className="rounded-lg bg-muted p-1">
      {OPTIONS.map(({ value, label }) => (
        <Button
          key={value}
          testID={`theme-${value}`}
          size="sm"
          role="radio"
          aria-checked={preference === value}
          variant={preference === value ? 'outline' : 'ghost'}
          onPress={() => {
            setColorScheme(value);
            setPreference(value);
          }}
        >
          {label}
        </Button>
      ))}
    </HStack>
  );
}
