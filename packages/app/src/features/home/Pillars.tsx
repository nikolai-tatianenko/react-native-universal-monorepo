import { Box, Heading, HStack, Text, VStack } from '@universal-ds/ui';

interface Pillar {
  id: string;
  title: string;
  body: string;
  /** Where in the repository it lives, so a reader can check the claim. */
  where: string;
}

const PILLARS: Pillar[] = [
  {
    id: 'tokens',
    title: 'One set of tokens',
    body: 'A single JSON source becomes CSS variables on the web and NativeWind themes on iOS and Android. Every text and surface pair is checked for WCAG AA contrast, in light and dark.',
    where: 'packages/tokens',
  },
  {
    id: 'native',
    title: 'Native where it counts',
    body: 'The same call runs C++ over JSI on phones, Rust under Tauri, Node under Electron and WebCrypto in the browser. The UI never knows which one answered.',
    where: 'packages/native, packages/platform',
  },
  {
    id: 'proof',
    title: 'Proved on every build',
    body: 'Nine quality gates, Playwright against each web target, the extension and Electron, and Maestro flows on an iPhone simulator and an Android emulator.',
    where: 'apps/e2e, apps/mobile/expo/.maestro',
  },
];

/** Three claims, each with the folder that backs it up. A list, not a card grid. */
export function Pillars() {
  return (
    <VStack testID="pillars" role="list" className="border-t border-border">
      {PILLARS.map((pillar) => (
        <HStack
          key={pillar.id}
          role="listitem"
          testID={`pillar-${pillar.id}`}
          gap={4}
          align="start"
          className="border-b border-border py-6"
        >
          <Box className="mt-2 h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden />
          <VStack gap={2} className="flex-1">
            <Heading level={3}>{pillar.title}</Heading>
            <Text className="max-w-2xl leading-relaxed text-muted-foreground">{pillar.body}</Text>
            <Text variant="code" className="self-start text-xs">
              {pillar.where}
            </Text>
          </VStack>
        </HStack>
      ))}
    </VStack>
  );
}
