import type { ReactNode } from 'react';
import { Linking, useWindowDimensions } from 'react-native';
import {
  Box,
  Heading,
  HStack,
  Pressable,
  ScrollView,
  Text,
  Toaster,
  VStack,
} from '@universal-ds/ui';
import { ComponentGallery } from '../features/ComponentGallery';
import { DeviceLab } from '../features/DeviceLab';
import { Hero, LINKS } from '../features/home/Hero';
import { Pillars } from '../features/home/Pillars';
import { InteractiveGallery } from '../features/InteractiveGallery';
import { SecureVault } from '../features/SecureVault';
import { ThemeToggle } from '../features/ThemeToggle';

export interface ShowcaseScreenProps {
  /** Name of the host shell, e.g. "Next.js", "Expo · iOS", "Tauri". */
  host: string;
  /** Extra host-specific content rendered at the end. */
  children?: ReactNode;
}

/** Three stacked squares: one component, many surfaces. Drawn with views, so it renders anywhere. */
function Mark() {
  return (
    <Box className="h-6 w-6" aria-hidden>
      <Box className="absolute top-0 left-0 h-4 w-4 rounded-[5px] bg-primary opacity-40" />
      <Box className="absolute top-1 left-1 h-4 w-4 rounded-[5px] bg-primary opacity-70" />
      <Box className="absolute top-2 left-2 h-4 w-4 rounded-[5px] bg-primary" />
    </Box>
  );
}

function TopBar() {
  return (
    <HStack justify="between" align="center" wrap gap={3}>
      <HStack gap={2} align="center">
        <Mark />
        <Text className="text-lg font-bold tracking-tight">universal-ds</Text>
      </HStack>
      <ThemeToggle />
    </HStack>
  );
}

/** A titled block of the page; the description is optional and kept to one short paragraph. */
function Section({
  title,
  description,
  children,
  testID,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <VStack gap={6} testID={testID}>
      <VStack gap={2}>
        <Heading level={2}>{title}</Heading>
        {description ? (
          <Text className="max-w-2xl leading-relaxed text-muted-foreground">{description}</Text>
        ) : null}
      </VStack>
      {children}
    </VStack>
  );
}

const IMPLEMENTATIONS = [
  ['iPhone and Android', 'C++ TurboModule over JSI, synchronous'],
  ['Browser and extension', 'WebCrypto (SubtleCrypto)'],
  ['Electron desktop app', 'Node crypto over a sandboxed IPC bridge'],
  ['Tauri desktop app', 'A Rust command'],
] as const;

/**
 * The shared home screen every app target renders: a product page whose live parts (the runtime
 * strip, the device lab) prove the claim on whatever device shows it. The Toaster sits outside the
 * scroll view.
 */
export function ShowcaseScreen({ host, children }: ShowcaseScreenProps) {
  const { width } = useWindowDimensions();
  const wide = width >= 960;

  return (
    <Box className="flex-1 bg-background">
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-5xl gap-16 px-5 pt-6 pb-16"
      >
        <TopBar />
        <Hero host={host} />

        <Section
          title="Same call, native answer"
          description="Press Hash. The screen asks for a SHA-256 the same way everywhere, and the badge names the code that computed it on this device."
          testID="section-device-lab"
        >
          <Box className={wide ? 'flex-row items-start gap-8' : 'gap-6'}>
            <VStack gap={6} className={wide ? 'flex-1' : undefined}>
              <DeviceLab />
              <SecureVault />
            </VStack>
            <VStack gap={4} className={wide ? 'w-80' : undefined}>
              {IMPLEMENTATIONS.map(([where, what]) => (
                <VStack key={where} gap={1} className="border-l-2 border-primary pl-4">
                  <Text variant="small">{where}</Text>
                  <Text variant="muted">{what}</Text>
                </VStack>
              ))}
            </VStack>
          </Box>
        </Section>

        <Section title="What holds it together">
          <Pillars />
        </Section>

        <Section
          title="Components"
          description="Every control below is the same component on every runtime: keyboard and screen reader support on the web, native gestures on phones, light and dark from the same tokens."
          testID="section-components"
        >
          <VStack gap={8}>
            <ComponentGallery />
            <InteractiveGallery />
            {children}
          </VStack>
        </Section>

        <HStack justify="between" wrap gap={3} className="border-t border-border pt-6">
          <Text variant="muted">Open source under Apache-2.0</Text>
          <Pressable role="link" onPress={() => void Linking.openURL(LINKS.source)}>
            <Text variant="muted" className="underline">
              Source on GitHub
            </Text>
          </Pressable>
        </HStack>
      </ScrollView>
      <Toaster />
    </Box>
  );
}
