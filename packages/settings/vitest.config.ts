import { defineProject } from 'vitest/config';

export default defineProject({
  resolve: {
    alias: {
      '@deepseek-ai/dsh-client-ui-primitives': '@dshai/test-support/ui-primitives',
    },
  },
  test: {
    include: ['src/**/__tests__/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    pool: 'threads',
  },
});
