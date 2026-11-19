'use client';

import type { ReactNode } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { StyleSheet } from 'react-native';

interface WebStyleSheet {
  getSheet(): { id: string; textContent: string };
}

/**
 * Streams react-native-web's atomic CSS into the server-rendered HTML so the
 * first paint is already styled (no flash before hydration).
 */
export function RNWStyleRegistry({ children }: { children: ReactNode }) {
  useServerInsertedHTML(() => {
    const sheet = (StyleSheet as unknown as WebStyleSheet).getSheet();
    return <style id={sheet.id} dangerouslySetInnerHTML={{ __html: sheet.textContent }} />;
  });
  return <>{children}</>;
}
