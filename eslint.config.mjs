// Shared base config: plugins import this file from their own eslint.config.mjs.
// Browser code may use DOM APIs but not Node.js built-ins. The Node types in
// tsconfig.client.json are there for its colocated Vitest tests, so this lint
// boundary guards shipped client code instead of running a second tsc project.
import { builtinModules } from 'node:module';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const nodeBuiltinSpecifiers = [
  ...new Set(builtinModules.flatMap((name) => (name.startsWith('node:') ? [name] : [name, `node:${name}`]))),
];
const nodeBuiltinPattern = `^(?:${nodeBuiltinSpecifiers
  .map((name) => name.replaceAll(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
  .join('|')})(?:\\/.*)?$`;

const browserOnlyGlobals = Object.keys(globals.node).filter((name) => !(name in globals.browser));
const boundaryMessage = 'Browser code must not depend on Node.js built-ins. Use a browser API instead.';

const browserFiles = ['src/client/**/*.{ts,tsx}', 'src/shared/**/*.{ts,tsx}'];

export default [
  {
    ignores: [
      '**/lib/**',
      '**/coverage/**',
      '**/out/**',
      '**/.tmp/**',
      '**/demo/data/**',
      '**/demo/dist/**',
      '**/demo/shots/**',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    },
  },
  {
    files: browserFiles,
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: nodeBuiltinSpecifiers, message: boundaryMessage }] }],
      'no-restricted-globals': ['error', ...browserOnlyGlobals.map((name) => ({ name, message: boundaryMessage }))],
      'no-restricted-syntax': [
        'error',
        {
          selector: `ImportExpression[source.type="Literal"][source.value=/${nodeBuiltinPattern}/]`,
          message: `${boundaryMessage} (dynamic import)`,
        },
        {
          selector: 'TSQualifiedName[left.type="Identifier"][left.name="NodeJS"]',
          message: `${boundaryMessage} (NodeJS type)`,
        },
      ],
    },
  },
];
