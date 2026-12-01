import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';
import { Box, HStack, Text, VStack, cn } from '@universal-ds/ui';

/** Every runtime the shared screen ships to, in the order a reader scans them. */
export const RUNTIMES = [
  'iOS',
  'Android',
  'Vite',
  'Next.js',
  'Rsbuild',
  'Electron',
  'Tauri',
  'Extension',
  'Storybook',
] as const;

/**
 * Which runtime chip a host lights up. Mobile hosts are named "Expo · iOS" / "Expo · Android";
 * any other host that is not in the list gets its own chip, so the current one is always shown.
 */
export function currentRuntime(host: string): string {
  const match = RUNTIMES.find((runtime) => host === runtime || host.endsWith(`· ${runtime}`));
  return match ?? host;
}

/** A dot that breathes once a second; still when the OS asks for reduced motion. */
function LiveDot() {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced || cancelled) return;
      const native = Platform.OS !== 'web';
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0.35, duration: 700, useNativeDriver: native }),
          Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: native }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);
  return (
    <Animated.View style={{ opacity }} aria-hidden importantForAccessibility="no">
      {/* Animated.View takes no className, so the dot itself is a styled Box. */}
      <Box className="h-2 w-2 rounded-full bg-success" />
    </Animated.View>
  );
}

export interface RuntimeStripProps {
  /** The host rendering this screen, e.g. "Vite" or "Expo · iOS". */
  host: string;
}

/**
 * The nine runtimes as a row of chips. The one rendering this very screen is lit, which is the
 * page's whole argument: the same code, running here.
 */
export function RuntimeStrip({ host }: RuntimeStripProps) {
  const current = currentRuntime(host);
  const chips: string[] = RUNTIMES.includes(current as (typeof RUNTIMES)[number])
    ? [...RUNTIMES]
    : [...RUNTIMES, current];

  return (
    <VStack gap={3} testID="runtime-strip">
      <Text variant="muted">Running here, and on every other target below.</Text>
      <HStack gap={2} wrap role="list" aria-label="Runtimes">
        {chips.map((runtime) => {
          const lit = runtime === current;
          return (
            <Box
              key={runtime}
              role="listitem"
              testID={lit ? 'runtime-current' : `runtime-${runtime}`}
              aria-current={lit ? 'true' : undefined}
              className={cn(
                'flex-row items-center gap-2 rounded-full border px-3 py-1.5',
                lit ? 'border-primary bg-accent' : 'border-border bg-card',
              )}
            >
              {lit ? <LiveDot /> : null}
              <Text
                className={cn(
                  'text-sm',
                  lit ? 'font-semibold text-accent-foreground' : 'text-muted-foreground',
                )}
              >
                {runtime === current ? host : runtime}
              </Text>
            </Box>
          );
        })}
      </HStack>
    </VStack>
  );
}
