import { Linking, useWindowDimensions } from 'react-native';
import { Box, Button, Heading, HStack, Text, VStack } from '@universal-ds/ui';
import { RuntimeStrip } from './RuntimeStrip';

export const LINKS = {
  source: 'https://github.com/nikolai-tatianenko/react-native-universal-monorepo',
  storybook: 'https://nikolai-tatianenko.github.io/react-native-universal-monorepo/storybook/',
} as const;

/** Soft light behind the headline. React Native 0.88 and the web both draw CSS gradients. */
const GLOW = {
  backgroundImage:
    'radial-gradient(closest-side, rgba(99, 102, 241, 0.34) 0%, rgba(99, 102, 241, 0.12) 55%, rgba(99, 102, 241, 0) 100%)',
} as object;

export interface HeroProps {
  /** The host rendering this screen, lit in the runtime strip. */
  host: string;
}

/** Headline, one sentence of proof, the two places to go next, and the live runtime strip. */
export function Hero({ host }: HeroProps) {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const size = wide ? 64 : 42;

  return (
    <Box className="relative">
      <Box
        pointerEvents="none"
        aria-hidden
        style={GLOW}
        className="absolute -top-40 -left-40 h-[640px] w-[900px] max-w-[160%]"
      />
      <VStack gap={wide ? 8 : 6} className="pt-6">
        <VStack gap={4}>
          <Heading
            level={1}
            style={{ fontSize: size, lineHeight: size * 1.04, letterSpacing: size * -0.035 }}
          >
            One interface.{'\n'}Every device.
          </Heading>
          <Text variant="lead" className={wide ? 'max-w-xl leading-8' : 'text-lg leading-7'}>
            A React Native design system that renders this exact screen on iOS, Android, three web
            bundlers, Electron, Tauri and a browser extension, with native code underneath where it
            counts.
          </Text>
        </VStack>
        <HStack gap={3} wrap>
          <Button testID="hero-storybook" onPress={() => void Linking.openURL(LINKS.storybook)}>
            Browse components
          </Button>
          <Button
            variant="outline"
            testID="hero-source"
            onPress={() => void Linking.openURL(LINKS.source)}
          >
            Read the source
          </Button>
        </HStack>
        <RuntimeStrip host={host} />
      </VStack>
    </Box>
  );
}
