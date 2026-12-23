/**
 * Unit tests for the browser half.
 *
 * The page loads `lib/client.js` as a classic script; these tests install the
 * same `window.__ModuleLoader__` facade, materialize the factory, and drive the
 * keydown listener against stubbed Client services. They cannot prove that
 * Chromium delivers the first character to the newly focused editor — only a
 * running app can — but they do cover the registration shape and every typing
 * guard.
 */
import assert from 'node:assert/strict';
import { test } from 'vitest';

interface SessionBinding {
  key?: string;
  ctx?: unknown;
}

interface SessionInput {
  focus(): void;
}

interface LayoutPanelInfo {
  activePanelId?: string | null;
}

interface ClientContext {
  effect(callback: () => void | (() => void), label: string): void;
  uiSession: {
    adapter: {
      current: {
        getSnapshot(): SessionBinding;
      };
    };
  };
  conversation: {
    input: {
      for(ctx: unknown): SessionInput | undefined;
    };
  };
  get(name: string):
    | {
        panelInfo?: {
          getSnapshot?: () => LayoutPanelInfo | undefined;
        };
      }
    | undefined;
}

interface EffectRecord {
  dispose: () => void;
  label: string;
}

interface TestEventTarget {
  closest(selector: string): unknown;
}

interface TestKeyEvent {
  key: string;
  keyCode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  target: TestEventTarget | null;
  composedPath(): unknown[];
}

type KeydownListener = (event: TestKeyEvent) => void;

interface TestWindow {
  listeners: Map<string, KeydownListener>;
  document: {
    querySelector(selector: string): unknown;
  };
  addEventListener(type: string, listener: KeydownListener): void;
  removeEventListener(type: string, listener: KeydownListener): void;
  __ModuleLoader__?: {
    load(value: ModuleRegistration): void;
  };
}

interface PluginModule {
  inject: Iterable<string>;
  apply(ctx: ClientContext): void;
}

interface ModuleRegistration {
  id: string;
  factory(): PluginModule;
}

interface TestOptions {
  modal?: unknown;
  binding?: SessionBinding;
  panel?: string;
  focus?: () => void;
  forInput?: () => SessionInput | undefined;
}

const testGlobals = globalThis as unknown as { window?: unknown };

/** Distinguishes module instances; ESM caches a specifier after its first import. */
let loads = 0;

/** Install and return the page globals the browser half uses. */
function installWindow({ modal }: TestOptions = {}): TestWindow {
  const listeners = new Map();
  const window: TestWindow = {
    listeners,
    document: {
      querySelector: () => modal ?? null,
    },
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type, listener) {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
  };
  testGlobals.window = window;
  return window;
}

/** Load the browser bundle and return the plugin object its factory builds. */
async function loadPlugin(options: TestOptions = {}): Promise<{ plugin: PluginModule; window: TestWindow }> {
  let registration: ModuleRegistration | undefined;
  const window = installWindow(options);
  window.__ModuleLoader__ = {
    load(value) {
      registration = value;
    },
  };
  loads += 1;
  await import(/* @vite-ignore */ `../lib/client.js?case=${loads}`);
  assert.ok(registration, 'client.js must register a module');
  assert.equal(registration.id, '@dshai/composer-focus');
  return { plugin: registration.factory(), window };
}

/**
 * Build a Client context stand-in.
 * @param options - session binding, active main panel, and focus spies.
 * @returns the fake context and captured effects.
 */
function makeContext({
  binding = { key: 'session-1', ctx: {} },
  panel = undefined,
  focus = () => {},
  forInput,
}: TestOptions = {}): { ctx: ClientContext; effects: EffectRecord[] } {
  const effects: EffectRecord[] = [];
  const ctx: ClientContext = {
    effect(callback, label) {
      const dispose = callback();
      effects.push({ dispose: typeof dispose === 'function' ? dispose : () => {}, label });
    },
    uiSession: { adapter: { current: { getSnapshot: () => binding } } },
    conversation: {
      input: {
        for: forInput ?? (() => ({ focus })),
      },
    },
    get(name) {
      if (name !== 'layout') return undefined;
      return panel === undefined ? undefined : { panelInfo: { getSnapshot: () => ({ activePanelId: panel }) } };
    },
  };
  return { ctx, effects };
}

/** Load, apply, and return everything a test drives. */
async function start(options: TestOptions = {}) {
  const { plugin, window } = await loadPlugin(options);
  const context = makeContext(options);
  plugin.apply(context.ctx);
  return { ...context, window };
}

/**
 * Dispatch one keydown through the installed listener.
 * @param window - the page facade built by installWindow.
 * @param overrides - key event fields to replace.
 * @returns the event handed to the listener.
 */
function press(window: TestWindow, overrides: Partial<TestKeyEvent> = {}): TestKeyEvent {
  const { target = { closest: () => null }, ...rest } = overrides;
  const event: TestKeyEvent = {
    key: 'a',
    keyCode: 65,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    defaultPrevented: false,
    target,
    composedPath: () => [target],
    ...rest,
  };
  const listener = window.listeners.get('keydown');
  assert.ok(listener, 'apply must install a keydown listener');
  listener(event);
  return event;
}

/** Run `body` with console.error muted; the failures under test log by design. */
function quietly(body: () => void): void {
  const original = console.error;
  console.error = () => {};
  try {
    body();
  } finally {
    console.error = original;
  }
}

test('registers one typing effect with only the services it uses', async () => {
  const { plugin } = await loadPlugin();
  assert.deepEqual([...plugin.inject], ['conversation', 'uiSession']);
  const { ctx, effects } = makeContext();
  plugin.apply(ctx);
  assert.equal(effects.length, 1);
  assert.equal(effects[0].label, 'composer-focus: type to focus');
  assert.equal(typeof effects[0].dispose, 'function');
});

test('focuses the session input when a printable key starts typing', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  press(window, { key: 'h', keyCode: 72 });
  assert.equal(focused, 1);
});

test('keeps Shift available for uppercase and symbol characters', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  press(window, { key: 'A', keyCode: 65, shiftKey: true });
  assert.equal(focused, 1);
});

test('leaves shortcut combinations alone', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  press(window, { ctrlKey: true });
  press(window, { metaKey: true });
  press(window, { altKey: true });
  assert.equal(focused, 0);
});

test('ignores non-character keys', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  for (const key of ['Enter', 'Tab', 'Escape', 'ArrowUp', 'Backspace', 'Delete', 'Dead', 'F1', 'Unidentified']) {
    press(window, { key, keyCode: 0 });
  }
  press(window, { key: ' ', keyCode: 32 });
  assert.equal(focused, 0, 'navigation, activation, and Space keep their page behavior');
});

test('ignores consumed keys, repeats, and compositions', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  press(window, { defaultPrevented: true });
  press(window, { repeat: true });
  press(window, { isComposing: true });
  assert.equal(focused, 0);
});

test('focuses before an input-method composition starts', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  press(window, { key: 'Process', keyCode: 229 });
  press(window, { key: 'Unidentified', keyCode: 229 });
  assert.equal(focused, 2);
});

test('ignores keys typed into another input or typeahead surface', async () => {
  let focused = 0;
  const { window } = await start({
    focus: () => {
      focused += 1;
    },
  });
  const selectors: string[] = [];
  press(window, {
    target: {
      closest(selector) {
        selectors.push(selector);
        return {};
      },
    },
  });
  assert.equal(focused, 0);
  assert.ok(selectors.length > 0);
  assert.match(selectors[0], /\.xterm/, 'the terminal is part of the owned surfaces');
  assert.match(selectors[0], /input/);
  assert.match(selectors[0], /\[role="menu"\]/);
});

test('declines while a modal layer is open', async () => {
  let focused = 0;
  const { window } = await start({
    modal: {},
    focus: () => {
      focused += 1;
    },
  });
  press(window);
  assert.equal(focused, 0);
});

test('declines while a global main panel replaces the conversation', async () => {
  let focused = 0;
  const { window } = await start({
    panel: 'settings',
    focus: () => {
      focused += 1;
    },
  });
  press(window);
  assert.equal(focused, 0);
});

test('declines without a retained session', async () => {
  let focused = 0;
  const { window } = await start({
    binding: { key: undefined },
    focus: () => {
      focused += 1;
    },
  });
  press(window);
  assert.equal(focused, 0);
});

test('declines when the session input cannot be resolved', async () => {
  const { window } = await start({
    forInput: () => {
      throw new Error('session generation ended');
    },
  });
  quietly(() => {
    assert.doesNotThrow(() => press(window));
  });
});

test('a failing focus does not escape the keydown listener', async () => {
  const { window } = await start({
    focus: () => {
      throw new Error('editor disposed');
    },
  });
  quietly(() => {
    assert.doesNotThrow(() => press(window));
  });
});

test('removes the keydown listener when the effect is disposed', async () => {
  const { window, effects } = await start();
  const effect = effects.find((entry) => entry.label === 'composer-focus: type to focus');
  assert.ok(effect, 'the typing listener is owned by an effect');
  effect.dispose();
  assert.equal(window.listeners.has('keydown'), false);
});
