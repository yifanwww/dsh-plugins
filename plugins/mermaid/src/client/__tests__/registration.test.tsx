import { expect, test, vi } from 'vitest';

import { BUNDLE_NAME, SETTINGS_SLOT } from '../constants.js';
import { apply } from '../index.js';
import { en, NS, zh } from '../messages.js';

test('registers the mermaid fence layer and bundle settings form', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true, settings: { theme: 'default' } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
    ),
  );
  const registeredOwners: string[] = [];
  const registrations: Array<{ options: unknown; component: unknown }> = [];
  const effectLabels: string[] = [];
  const disposers: Array<() => void> = [];
  let dictionaries: unknown;

  const dispose = (): void => {};
  const ctx = {
    effect(effect: () => void | (() => void), label: string): void {
      effectLabels.push(label);
      const disposer = effect();
      if (typeof disposer === 'function') disposers.push(disposer);
    },
    get(name: 'fileActions'): undefined {
      expect(name).toBe('fileActions');
      return undefined;
    },
    locale: {
      register(namespace: string, values: unknown): () => void {
        expect(namespace).toBe(NS);
        dictionaries = values;
        return dispose;
      },
    },
    slots: {
      inject(owner: string, callback: () => void | (() => void)): () => void {
        registeredOwners.push(owner);
        callback();
        return dispose;
      },
      register(options: unknown, component: unknown): () => void {
        registrations.push({ options, component });
        return dispose;
      },
    },
  };

  try {
    apply(ctx);

    expect(registeredOwners).toEqual(['conversation.chat.markdown.fence', SETTINGS_SLOT]);
    expect(registrations).toHaveLength(2);
    expect(registrations[0]?.options).toEqual({
      name: 'conversation.chat.markdown.fence',
      id: 'mermaid',
      key: 'mermaid',
      locale: NS,
    });
    expect(registrations[1]?.options).toEqual({
      name: SETTINGS_SLOT,
      key: BUNDLE_NAME,
      locale: NS,
    });
    expect(typeof registrations[0]?.component).toBe('function');
    expect(typeof registrations[1]?.component).toBe('function');
    expect(dictionaries).toEqual({ en, zh });
    expect(effectLabels).toEqual(['mermaid: dictionaries', 'mermaid: settings refresh']);
  } finally {
    for (const disposer of disposers) disposer();
    vi.unstubAllGlobals();
  }
});
