import { addProjectConfiguration, type Tree } from '@nx/devkit';
import { createTreeWithEmptyWorkspace } from '@nx/devkit/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { componentGenerator } from './generator';

describe('component generator', () => {
  let tree: Tree;

  beforeEach(() => {
    tree = createTreeWithEmptyWorkspace();
    addProjectConfiguration(tree, 'ui', { root: 'packages/ui', sourceRoot: 'packages/ui/src' });
    tree.write(
      'packages/ui/src/index.ts',
      [
        "export { cn } from './lib/cn';",
        "export * from './components/avatar';",
        "export * from './components/text';",
        '',
      ].join('\n'),
    );
  });

  it('creates component, test, story and barrel', async () => {
    await componentGenerator(tree, { name: 'progress-bar' });
    const dir = 'packages/ui/src/components/progress-bar';
    for (const file of [
      'ProgressBar.tsx',
      'ProgressBar.test.tsx',
      'ProgressBar.stories.tsx',
      'index.ts',
    ]) {
      expect(tree.exists(`${dir}/${file}`), file).toBe(true);
    }
    const source = tree.read(`${dir}/ProgressBar.tsx`, 'utf-8');
    expect(source).toContain('export function ProgressBar(');
    expect(source).toContain('progressBarVariants');
    expect(tree.read(`${dir}/ProgressBar.stories.tsx`, 'utf-8')).toContain(
      "'Components/Progress Bar'",
    );
  });

  it('registers the export in sorted order', async () => {
    await componentGenerator(tree, { name: 'Popover' });
    const index = tree.read('packages/ui/src/index.ts', 'utf-8')!;
    const lines = index.split('\n').filter((l) => l.includes('./components/'));
    expect(lines).toEqual([
      "export * from './components/avatar';",
      "export * from './components/popover';",
      "export * from './components/text';",
    ]);
  });

  it('can skip the story', async () => {
    await componentGenerator(tree, { name: 'Chip', skipStory: true });
    expect(tree.exists('packages/ui/src/components/chip/Chip.stories.tsx')).toBe(false);
  });

  it('refuses to overwrite an existing component', async () => {
    await componentGenerator(tree, { name: 'Chip' });
    await expect(componentGenerator(tree, { name: 'Chip' })).rejects.toThrow(/already exists/);
  });
});
