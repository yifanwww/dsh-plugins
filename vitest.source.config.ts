import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['plugins/*/vitest.source.config.ts', 'packages/*/vitest.source.config.ts'],
    coverage: {
      include: ['plugins/*/src/**/*.{ts,tsx}', 'packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/*.d.ts', '**/types.ts', '**/__tests__/**'],
      reporter: ['text', 'html'],
    },
  },
});
