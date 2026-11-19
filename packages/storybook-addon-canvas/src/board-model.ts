/**
 * Pure board logic (no React, no Storybook): grouping, layout and URLs. Unit
 * tested in isolation.
 */

export interface IndexEntry {
  id: string;
  title: string;
  name: string;
  type: 'story' | 'docs';
  tags?: string[];
}

export interface StoryIndex {
  v: number;
  entries: Record<string, IndexEntry>;
}

export type ThemeMode = 'light' | 'dark' | 'both';

export interface Viewport {
  id: string;
  label: string;
  width: number;
}

export const VIEWPORTS: readonly Viewport[] = [
  { id: 'phone', label: 'Phone', width: 390 },
  { id: 'tablet', label: 'Tablet', width: 768 },
  { id: 'desktop', label: 'Desktop', width: 1200 },
];

export interface StoryGroup {
  title: string;
  stories: IndexEntry[];
}

/** Stories (not docs) grouped by component title, in index order. */
export function groupStories(index: StoryIndex, filter = ''): StoryGroup[] {
  const needle = filter.trim().toLowerCase();
  const groups = new Map<string, IndexEntry[]>();
  for (const entry of Object.values(index.entries)) {
    if (entry.type !== 'story') continue;
    const haystack = `${entry.title} ${entry.name}`.toLowerCase();
    if (needle && !haystack.includes(needle)) continue;
    const list = groups.get(entry.title) ?? [];
    list.push(entry);
    groups.set(entry.title, list);
  }
  return [...groups].map(([title, stories]) => ({ title, stories }));
}

export function themesFor(mode: ThemeMode): ('light' | 'dark')[] {
  return mode === 'both' ? ['light', 'dark'] : [mode];
}

/** URL of a story rendered alone, with the theme global applied. */
export function storyUrl(id: string, theme: 'light' | 'dark', base = 'iframe.html'): string {
  const params = new URLSearchParams({ id, viewMode: 'story', globals: `theme:${theme}` });
  return `${base}?${params.toString()}`;
}

export interface Transform {
  x: number;
  y: number;
  scale: number;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 2;

export const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** Zoom by `factor` keeping the board point under (cx, cy) fixed on screen. */
export function zoomAt(t: Transform, factor: number, cx: number, cy: number): Transform {
  const scale = clampScale(t.scale * factor);
  const ratio = scale / t.scale;
  return { scale, x: cx - (cx - t.x) * ratio, y: cy - (cy - t.y) * ratio };
}

/** Transform that fits content of size (w, h) into a viewport, with padding. */
export function fitTransform(
  content: { width: number; height: number },
  viewport: { width: number; height: number },
  padding = 32,
): Transform {
  if (content.width === 0 || content.height === 0) return { x: padding, y: padding, scale: 1 };
  const scale = clampScale(
    Math.min(
      (viewport.width - padding * 2) / content.width,
      (viewport.height - padding * 2) / content.height,
      1,
    ),
  );
  return {
    scale,
    x: (viewport.width - content.width * scale) / 2,
    y: padding,
  };
}
