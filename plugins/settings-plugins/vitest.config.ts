import { defineProject } from 'vitest/config';

export default defineProject({
  resolve: {
    alias: {
      '@deepseek-ai/dsh-client-ui-primitives': '@dshai/test-support/ui-primitives',
    },
  },
  test: {
    projects: [
      {
        test: {
          name: 'client',
          include: ['src/client/**/__tests__/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
        },
      },
      {
        test: {
          name: 'host',
          include: ['src/{host,shared}/**/__tests__/**/*.test.ts'],
          environment: 'node',
        },
      },
    ],
  },
});
