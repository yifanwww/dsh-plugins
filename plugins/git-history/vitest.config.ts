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
          name: 'jsdom',
          include: ['src/client/**/__tests__/**/*.jsdom.test.{ts,tsx}'],
          environment: 'jsdom',
          pool: 'threads',
        },
      },
      {
        test: {
          name: 'node',
          include: ['src/{host,shared}/**/__tests__/**/*.test.ts', 'src/client/**/__tests__/**/*.node.test.ts'],
          environment: 'node',
          pool: 'threads',
        },
      },
    ],
  },
});
