// @ts-check
import js from '@eslint/js';
import nx from '@nx/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier/flat';
import react from 'eslint-plugin-react';
import globals from 'globals';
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
export default tseslint.config(
  {
    ignores: [
      '**/node_modules',
      '**/dist',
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
      '**/*.d.ts',
      '**/expo-env.d.ts',
      '**/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  // Type-aware rules: the strictest preset typescript-eslint ships.
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        // Every TS file must belong to a project tsconfig (configs included).
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // CommonJS tool configs (Metro, Babel) are loaded with require().
    files: ['**/*.{js,cjs}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { react },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      'react/prop-types': 'off',
      'react/jsx-key': 'error',
      'react/no-array-index-key': 'warn',
      'react/self-closing-comp': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    plugins: { '@nx': nx, 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/consistent-type-imports': 'error',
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
  // Must be last: turns off rules that conflict with Prettier.
  prettier,
);
