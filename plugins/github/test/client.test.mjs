/**
 * Unit tests for the browser half's module and slot registration.
 *
 * These load the classic script through the page's module-loader facade with a
 * minimal React stand-in, then apply the returned plugin to a Client context
 * stand-in. They pin the package id, the two slots, the sidebar entry, and the
 * locale dictionaries; painting the panel is left to a running app.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

let loads = 0;

function element(type, props) {
  const { children, ...rest } = props ?? {};
  return {
    type,
    props: rest,
    children: children === undefined ? [] : Array.isArray(children) ? children : [children],
  };
}

const React = {
  createElement(type, props, ...children) {
    return { type, props: props ?? {}, children };
  },
  useState(initial) {
    return [typeof initial === 'function' ? initial() : initial, () => {}];
  },
  useEffect() {},
  useMemo(compute) {
    return compute();
  },
  useCallback(callback) {
    return callback;
  },
  createContext(value) {
    return { Provider: 'Provider', Consumer: 'Consumer', value };
  },
  useContext() {
    return {};
  },
  forwardRef(render) {
    return render;
  },
  useRef(initial) {
    return { current: initial };
  },
};

const jsxRuntime = {
  Fragment: 'fragment',
  jsx: element,
  jsxs: element,
};

function installWindow() {
  const window = {
    __ModuleLoader__: {
      load(value) {
        window.registration = value;
      },
    },
    registration: undefined,
  };
  globalThis.window = window;
  return { window };
}

test('client.js registers the GitHub main panel and sidebar entry', async (t) => {
  const originalWindow = globalThis.window;
  t.after(() => {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });

  const { window } = installWindow();
  loads += 1;
  await import(`../lib/client.js?case=${loads}`);
  assert.ok(window.registration, 'client.js must register a module');
  assert.equal(window.registration.id, 'dsh-plugin-github');
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');
  assert.match(source, /state:\s*['"]api\/dsh-plugin-github\/state['"]/);
  assert.doesNotMatch(source, /['"]\/api\/dsh-plugin-github\//);

  const plugin = window.registration.factory((name) => {
    if (name === 'react') return React;
    if (name === 'react/jsx-runtime') return jsxRuntime;
    throw new Error(`unexpected module request: ${name}`);
  });
  assert.deepEqual(plugin.inject, ['slots', 'locale']);

  const registrations = [];
  const dictionaries = [];
  let labels;
  const ctx = {
    effect(callback) {
      const dispose = callback();
      return typeof dispose === 'function' ? dispose : () => {};
    },
    locale: {
      register(namespace, dicts) {
        dictionaries.push({ namespace, dicts });
        return () => {};
      },
      bind() {
        labels = (key) => (key === 'panel' ? 'GitHub' : key);
        return labels;
      },
    },
    slots: {
      inject(_owner, callback) {
        callback();
        return () => {};
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
  };

  plugin.apply(ctx);
  assert.equal(registrations.length, 2);
  const main = registrations.find((entry) => entry.options.name === 'main');
  const sidebar = registrations.find((entry) => entry.options.name === 'sidebar.panellist');
  assert.ok(main, 'one main panel registration');
  assert.equal(main.options.key, 'github');
  assert.equal(typeof main.component, 'function');
  assert.ok(sidebar, 'one sidebar entry registration');
  assert.equal(sidebar.options.id, 'github');
  assert.equal(sidebar.options.order, 20);
  assert.equal(sidebar.options.label(), 'GitHub');
  assert.equal(typeof sidebar.component, 'function');

  assert.equal(dictionaries.length, 1);
  assert.equal(dictionaries[0].namespace, 'dsh-plugin-github');
  assert.ok(dictionaries[0].dicts.en.title === 'GitHub');
  assert.ok(dictionaries[0].dicts.zh.homeTitle === '欢迎使用 GitHub');
  assert.ok(dictionaries[0].dicts.en.addRepository === 'Add repository');
  assert.ok(dictionaries[0].dicts.en.removeRepository === 'Remove');
  assert.deepEqual(
    Object.keys(dictionaries[0].dicts.en).sort(),
    Object.keys(dictionaries[0].dicts.zh).sort(),
    'both locale dictionaries define the same keys',
  );
  assert.equal(typeof window.registration.meta, 'function', 'client.js must register stylesheet metadata');
  const stylesheets = window.registration.meta().stylesheets;
  assert.deepEqual(Object.keys(stylesheets), ['client.css']);
  const css = stylesheets['client.css'].text();
  assert.match(css, /\.dsh-plugin-github-page\s*\{/);
  assert.match(
    css,
    /\.dsh-plugin-github-current-repository\s*\{[^}]*padding:\s*3px 10px;\s*font-size:\s*13px;\s*line-height:\s*20px;/,
    'the repository label matches the 28px height of the switch button',
  );
  assert.match(css, /\.dsh-plugin-github-icon-button\s*\{[^}]*height:\s*28px;/);
  assert.doesNotMatch(css, /\.dsh-plugin-github-header-actions\b/, 'the refresh button moves next to the switch');
  assert.match(css, /\.dsh-plugin-github-icon-button:disabled\s*\{[^}]*opacity:\s*0\.55;/);
  assert.match(
    css,
    /\.dsh-plugin-github-refresh\[aria-busy[^\]]*\] svg\s*\{[^}]*animation:\s*dsh-plugin-github-refresh-spin\s+0\.8s\s+linear\s+infinite;/,
    'the loading icon keeps spinning for as long as the button is busy',
  );
  assert.match(source, /name:\s*["']refresh-cw["']/, 'the refresh button uses the Lucide refresh icon');
  assert.match(source, /name:\s*["']loader-circle["']/, 'the loading state uses the Lucide loading icon');
  assert.equal((css.match(/\{/g) ?? []).length, (css.match(/\}/g) ?? []).length, 'styles have balanced braces');
  const allowedVariables = new Set([
    '--dsw-alias-bg-base',
    '--dsw-alias-bg-layer-1',
    '--dsw-alias-bg-layer-2',
    '--dsw-alias-border-l1',
    '--dsw-alias-border-l2',
    '--dsw-alias-brand-primary',
    '--dsw-alias-interactive-bg-active',
    '--dsw-alias-interactive-bg-hover',
    '--dsw-alias-interactive-bg-hover-solid',
    '--dsw-alias-label-primary',
    '--dsw-alias-label-secondary',
    '--dsw-alias-state-error-primary',
    '--dsw-alias-state-idle-primary',
    '--dsw-alias-state-success-primary',
    '--dsw-alias-state-warn-primary',
    '--dsh-frame-top-clearance',
  ]);
  for (const match of css.matchAll(/var\((--[a-z0-9-]+)/g)) {
    assert.ok(allowedVariables.has(match[1]), `unexpected CSS variable ${match[1]}`);
  }
  for (const [, selector, body] of css.matchAll(/([^{}]+:hover[^{}]*)\{([^{}]*)\}/g)) {
    assert.doesNotMatch(
      body,
      /var\(--dsw-alias-bg-layer-\d+\)/,
      `${selector.trim()} must use an interaction color instead of a background layer`,
    );
  }
  assert.match(
    css,
    /\.dsh-plugin-github-row\[aria-current[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'the selected row needs a visible active fill in both themes',
  );
  assert.match(
    css,
    /\.dsh-plugin-github-segmented button\[aria-pressed[^\]]*\]\s*\{[^}]*background:\s*var\(--dsw-alias-interactive-bg-active\)/,
    'the pressed filter needs a visible active fill in both themes',
  );

  const mark = sidebar.component({ size: 16 });
  assert.equal(mark.type, 'svg');
  assert.equal(mark.props.fill, 'currentColor');
  assert.equal(mark.children[0].type, 'path');
  assert.match(mark.children[0].props.d, /^M6\.766 11\.328/);
});
