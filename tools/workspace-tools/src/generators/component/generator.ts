import {
  formatFiles,
  generateFiles,
  joinPathFragments,
  names,
  readProjectConfiguration,
  type Tree,
} from '@nx/devkit';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ComponentGeneratorSchema } from './schema';

const here = dirname(fileURLToPath(import.meta.url));

/**
 * `nx g @universal-ds/workspace-tools:component Tooltip`
 *
 * Creates src/components/<file-name>/ with a tailwind-variants component built
 * on the universal primitives, a Vitest test, a Storybook story and a barrel,
 * then registers the export in the library entry point.
 */
export async function componentGenerator(tree: Tree, options: ComponentGeneratorSchema) {
  const project = readProjectConfiguration(tree, options.project ?? 'ui');
  const n = names(options.name);
  const componentsDir = joinPathFragments(project.root, 'src/components');
  const target = joinPathFragments(componentsDir, n.fileName);

  if (tree.exists(target)) {
    throw new Error(`Component "${n.className}" already exists at ${target}.`);
  }

  generateFiles(tree, joinPathFragments(here, 'files'), componentsDir, {
    ...n,
    title: n.className.replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
    tmpl: '',
  });

  if (options.skipStory) {
    tree.delete(joinPathFragments(target, `${n.className}.stories.tsx`));
  }

  addExport(tree, joinPathFragments(project.root, 'src/index.ts'), n.fileName);
  await formatFiles(tree);
}

/** Insert `export * from './components/<name>'` keeping component exports sorted. */
export function addExport(tree: Tree, indexPath: string, fileName: string) {
  const line = `export * from './components/${fileName}';`;
  const source = tree.read(indexPath, 'utf-8') ?? '';
  if (source.includes(line)) return;

  const lines = source.split('\n');
  const exports = lines
    .map((text, index) => ({ text, index }))
    .filter(({ text }) => text.startsWith("export * from './components/"));

  if (exports.length === 0) {
    tree.write(indexPath, `${source.trimEnd()}\n${line}\n`);
    return;
  }

  const insertAfter = exports.filter(({ text }) => text < line).pop();
  const at = insertAfter ? insertAfter.index + 1 : (exports[0]?.index ?? lines.length);
  lines.splice(at, 0, line);
  tree.write(indexPath, lines.join('\n'));
}

export default componentGenerator;
