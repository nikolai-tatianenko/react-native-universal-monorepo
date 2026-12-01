import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { RNWStyleRegistry } from './rnw-style-registry';
import './globals.css';

export const metadata: Metadata = {
  title: 'universal-ds · Next.js',
  description: 'universal-ds universal design system, rendered by Next.js (App Router).',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RNWStyleRegistry>{children}</RNWStyleRegistry>
      </body>
    </html>
  );
}
