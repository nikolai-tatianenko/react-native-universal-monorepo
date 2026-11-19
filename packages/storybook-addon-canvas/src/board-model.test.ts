import { describe, expect, it } from 'vitest';
import {
  MAX_SCALE,
  MIN_SCALE,
  fitTransform,
  groupStories,
  storyUrl,
  themesFor,
  zoomAt,
  type StoryIndex,
} from './board-model';

const index: StoryIndex = {
  v: 5,
  entries: {
    'intro--docs': { id: 'intro--docs', title: 'Intro', name: 'Docs', type: 'docs' },
    'button--primary': { id: 'button--primary', title: 'Button', name: 'Primary', type: 'story' },
    'button--sizes': { id: 'button--sizes', title: 'Button', name: 'Sizes', type: 'story' },
    'card--default': { id: 'card--default', title: 'Card', name: 'Default', type: 'story' },
  },
};

describe('groupStories', () => {
  it('groups stories by title and skips docs', () => {
    expect(groupStories(index).map((g) => [g.title, g.stories.length])).toEqual([
      ['Button', 2],
      ['Card', 1],
    ]);
  });

  it('filters by title or story name, case-insensitively', () => {
    expect(groupStories(index, 'SIZES').flatMap((g) => g.stories.map((s) => s.id))).toEqual([
      'button--sizes',
    ]);
  });
});

describe('urls and themes', () => {
  it('builds an isolated story URL with the theme global', () => {
    expect(storyUrl('button--primary', 'dark')).toBe(
      'iframe.html?id=button--primary&viewMode=story&globals=theme%3Adark',
    );
  });

  it('expands "both" into light and dark columns', () => {
    expect(themesFor('both')).toEqual(['light', 'dark']);
    expect(themesFor('dark')).toEqual(['dark']);
  });
});

describe('zoom and fit', () => {
  it('keeps the point under the cursor fixed while zooming', () => {
    const t = zoomAt({ x: 0, y: 0, scale: 1 }, 2, 100, 50);
    expect(t).toEqual({ x: -100, y: -50, scale: 2 });
    // Board point (100, 50) maps back to screen (100, 50).
    expect(100 * t.scale + t.x).toBe(100);
  });

  it('clamps the scale', () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 100, 0, 0).scale).toBe(MAX_SCALE);
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 0.0001, 0, 0).scale).toBe(MIN_SCALE);
  });

  it('fits large content into the viewport without upscaling small content', () => {
    const big = fitTransform({ width: 4000, height: 2000 }, { width: 1000, height: 800 });
    expect(big.scale).toBeCloseTo((1000 - 64) / 4000);
    const small = fitTransform({ width: 200, height: 100 }, { width: 1000, height: 800 });
    expect(small.scale).toBe(1);
  });
});
