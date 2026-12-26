// Plugins and private helper packages compose these layers from their own
// eslint.config.mjs. A layer describes one runtime surface: Host code, browser
// client code, portable shared code, or test-only code. Browser code may use DOM
// APIs but not Node.js built-ins. The Node types in tsconfig.client.json are
// there for its colocated Vitest tests, so this lint boundary guards shipped
// client code instead of running a second tsc project.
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

// Resolve the target's source slice relative to the root, so nested modules and
// re-exports follow the same rule. Callers pass the importing slice explicitly
// because a flat browser or Host helper package has no src/<slice> directory.
function sourceArea(filename) {
  const path = relative(import.meta.dirname, filename).replaceAll('\\', '/');
  return /(?:^|\/)src\/(host|client|shared)(?:\/|$)/.exec(path)?.[1];
}

const runtimeImports = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { from: { enum: ['host', 'client', 'shared'] } },
        required: ['from'],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const from = context.options[0].from;
    function check(node) {
      const specifier =
        node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : node?.value;
      if (typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      const to = sourceArea(resolve(dirname(context.filename), specifier));
      if (from === to || (to !== 'host' && to !== 'client')) return;
      context.report({
        node,
        message: '{{from}} code cannot import {{to}} code. Move portable code to src/shared/ or use a Host route.',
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

const dsh = {
  rules: { 'runtime-imports': runtimeImports },
};

const browserRules = {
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
};

export const base = [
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
];

// Runtime layers skip test files. The test layer is the only place that relaxes
// the production boundaries and adds the Node and Vitest globals tests use.
function runtimeFiles(kind, files) {
  return [
    {
      files,
      ignores: ['**/__tests__/**'],
      plugins: { dsh },
      languageOptions: { globals: kind === 'host' ? globals.node : globals.browser },
      rules: {
        'dsh/runtime-imports': ['error', { from: kind }],
        ...(kind === 'host' ? {} : browserRules),
      },
    },
  ];
}

export function host(files) {
  return runtimeFiles('host', files);
}

export function client(files) {
  return runtimeFiles('client', files);
}

export function shared(files) {
  return runtimeFiles('shared', files);
}

export function test(files) {
  return [
    {
      files,
      languageOptions: { globals: { ...globals.node, ...globals.vitest } },
    },
  ];
}

export default [...base];
