import { defineProject } from 'vitest/config';

export default defineProject({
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
