import type { ReactNode } from 'react';
import {
  Badge,
  Heading,
  HStack,
  ScrollView,
  Separator,
  Text,
  Toaster,
  Box,
  VStack,
} from '@universal-ds/ui';
import { ComponentGallery } from '../features/ComponentGallery';
import { DeviceLab } from '../features/DeviceLab';
import { InteractiveGallery } from '../features/InteractiveGallery';
import { ThemeToggle } from '../features/ThemeToggle';

export interface ShowcaseScreenProps {
  /** Name of the host shell, e.g. "Next.js", "Expo", "Tauri". */
  host: string;
  /** Extra host-specific content rendered at the end. */
  children?: ReactNode;
}

/** The shared screen every app target renders. The Toaster sits outside the scroll view. */
export function ShowcaseScreen({ host, children }: ShowcaseScreenProps) {
  return (
    <Box className="flex-1 bg-background">
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="mx-auto w-full max-w-3xl gap-8 px-5 py-8"
      >
        <VStack gap={3}>
          <HStack justify="between" wrap gap={3}>
            <HStack gap={2}>
              <Heading level={1}>universal-ds</Heading>
              <Badge variant="secondary">{host}</Badge>
            </HStack>
            <ThemeToggle />
          </HStack>
          <Text variant="lead">
            One design system for iOS, Android, web, Electron, Tauri and browser extensions.
          </Text>
        </VStack>

        <Separator />
        <DeviceLab />
        <Separator />
        <ComponentGallery />
        <Separator />
        <InteractiveGallery />
        {children}
      </ScrollView>
      <Toaster />
    </Box>
  );
}
