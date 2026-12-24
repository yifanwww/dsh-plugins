import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['plugins/*/vitest.artifact.config.ts'],
  },
});
