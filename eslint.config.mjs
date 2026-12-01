// @ts-check
import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier/flat';
import react from 'eslint-plugin-react';
import globals from 'globals';
import * as jsoncParser from 'jsonc-eslint-parser';
import tseslint from 'typescript-eslint';

/**
 * Architecture rules (enforced by @nx/enforce-module-boundaries):
 *
 *   type:app      -> anything below (feature, ui, platform, native, tokens)
 *   type:feature  -> type:ui, type:platform, type:tokens, type:util
 *   type:ui       -> type:tokens, type:util
 *   type:platform -> type:native, type:util
 *   type:native   -> type:util
 *   type:tokens   -> (nothing)
 */
const CODE = ['**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}'];
const TS = ['**/*.{ts,tsx,mts,cts}'];
const JS = ['**/*.{js,jsx,mjs,cjs}'];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules',
      // Local state of agent plugins; they gitignore it from the inside, which ESLint does not read.
      '.remember',
      '**/dist',
      '**/dist-native',
      '**/coverage',
      '**/storybook-static',
      '**/.nx',
      '**/.expo',
      '**/.next',
      '**/.output',
      '**/.wxt',
      '**/out',
      '**/android',
      '**/ios',
      '**/src-tauri/target',
      '**/src-tauri/gen',
      '**/test-results',
      '**/playwright-report',
      '**/*.d.ts',
      '**/expo-env.d.ts',
      '**/next-env.d.ts',
    ],
  },

  // ---------------------------------------------------------------- code ---
  {
    files: CODE,
    extends: [
      js.configs.recommended,
      // Type-aware rules: the strictest presets typescript-eslint ships.
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        // Every TS file must belong to a project tsconfig (configs included).
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { '@nx': nx, 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@nx/enforce-module-boundaries': [
        'error',
        {
          // Workspace packages are consumed from source (ADR 0001), not prebuilt.
          enforceBuildableLibDependency: false,
          allow: [],
          depConstraints: [
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:ui',
                'type:platform',
                'type:native',
                'type:tokens',
                'type:util',
              ],
            },
            {
              sourceTag: 'type:feature',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:ui',
                'type:platform',
                'type:tokens',
                'type:util',
              ],
            },
            {
              sourceTag: 'type:ui',
              onlyDependOnLibsWithTags: ['type:ui', 'type:tokens', 'type:util'],
            },
            {
              sourceTag: 'type:platform',
              onlyDependOnLibsWithTags: ['type:platform', 'type:native', 'type:util'],
            },
            { sourceTag: 'type:native', onlyDependOnLibsWithTags: ['type:util'] },
            { sourceTag: 'type:tokens', onlyDependOnLibsWithTags: [] },
            { sourceTag: 'type:tool', onlyDependOnLibsWithTags: ['type:tool', 'type:util'] },
          ],
        },
      ],
    },
  },
  {
    files: JS,
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // CommonJS tool configs (Metro, Babel) are loaded with require().
    files: ['**/*.{js,cjs}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: TS,
    plugins: { react },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      'react/prop-types': 'off',
      'react/jsx-key': 'error',
      'react/no-array-index-key': 'warn',
      'react/self-closing-comp': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', '**/*.stories.tsx'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },
  {
    // Storybook manager code is bundled with the classic JSX runtime.
    files: ['packages/storybook-addon-canvas/src/**/*.tsx'],
    rules: { 'react/jsx-uses-react': 'error', 'react/react-in-jsx-scope': 'error' },
  },

  // ------------------------------------------------------- package.json ---
  {
    // Every import must be declared in the importing project's package.json.
    // Catches packages that only resolve thanks to hoisting or a stale install.
    files: ['**/package.json'],
    languageOptions: { parser: jsoncParser },
    plugins: { '@nx': nx },
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          // JIT packages have no build target; every project has typecheck.
          buildTargets: ['build', 'typecheck'],
          checkMissingDependencies: true,
          checkObsoleteDependencies: false,
          checkVersionMismatches: false,
          includeTransitiveDependencies: false,
          ignoredFiles: [
            '{projectRoot}/**/*.config.{js,cjs,mjs,ts}',
            '{projectRoot}/**/*.{test,spec}.{ts,tsx}',
            '{projectRoot}/**/*.stories.{ts,tsx}',
            '{projectRoot}/.storybook/**/*',
            '{projectRoot}/vitest.setup.ts',
            '{projectRoot}/scripts/**/*',
            '{projectRoot}/test/**/*',
            '{projectRoot}/tests/**/*',
          ],
        },
      ],
    },
  },

  {
    // Intentional exceptions: electron-builder requires `electron` as a
    // devDependency; web apps import `react-native` only through the
    // react-native-web alias.
    files: ['apps/desktop/electron/package.json', 'apps/web/*/package.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          buildTargets: ['build', 'typecheck'],
          checkMissingDependencies: true,
          checkObsoleteDependencies: false,
          checkVersionMismatches: false,
          ignoredDependencies: ['electron', 'react-native'],
          ignoredFiles: [
            '{projectRoot}/**/*.config.{js,cjs,mjs,ts}',
            '{projectRoot}/**/*.{test,spec}.{ts,tsx}',
          ],
        },
      ],
    },
  },

  // Must be last: turns off rules that conflict with Prettier.
  prettier,
);
