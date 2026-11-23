import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/core/**/*.test.ts', 'src/ui/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      include: ['src/core/**', 'src/ui/**'],
      reporter: ['text', 'json-summary'],
      reportsDirectory: '../../.qualitygate/dashboard-vitest-coverage',
      thresholds: { lines: 80, branches: 70, functions: 80, statements: 80 },
    },
    environment: 'node',
  },
});
