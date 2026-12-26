// Plugins and shared packages import this base from their own eslint.config.mjs.
// Browser code may use DOM APIs but not Node.js built-ins. The Node types in
// tsconfig.client.json are there for its colocated Vitest tests, so this lint
// boundary guards shipped client code instead of running a second tsc project.
import { builtinModules } from 'node:module';
import { dirname, relative, resolve } from 'node:path';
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

// Resolve from the importing file so nested modules and re-exports follow the same rule.
function sourceArea(filename) {
  const path = relative(import.meta.dirname, filename).replaceAll('\\', '/');
  return /(?:^|\/)src\/(host|client|shared)(?:\/|$)/.exec(path)?.[1];
}

const runtimeImports = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const from = sourceArea(context.filename);
    function check(node) {
      const specifier =
        node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : node?.value;
      if (typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      const to = sourceArea(resolve(dirname(context.filename), specifier));
      if (from === to || (to !== 'host' && to !== 'client')) return;
      context.report({
        node,
        message: 'src/{{from}}/ cannot import src/{{to}}/. Move portable code to src/shared/ or use a Host route.',
        data: { from, to },
      });
    }

    return {
      'ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression, TSImportType': (node) =>
        check(node.source),
      TSExternalModuleReference: (node) => check(node.expression),
      'CallExpression[callee.name="require"]': (node) => check(node.arguments[0]),
    };
  },
};

const base = [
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
    files: [...browserFiles, 'src/host/**/*.{ts,tsx}'],
    ignores: ['**/__tests__/**'],
    plugins: { dsh: { rules: { 'runtime-imports': runtimeImports } } },
    rules: { 'dsh/runtime-imports': 'error' },
  },
];

export function browserRestrictions(files) {
  return {
    files,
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
  };
}

export default [...base, browserRestrictions(browserFiles)];
