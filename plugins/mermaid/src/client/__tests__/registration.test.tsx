import { expect, test } from 'vitest';

import { apply } from '../index.js';
import { en, NS, zh } from '../messages.js';

test('registers the mermaid layer in the Chat Markdown fence slot', () => {
  const registeredOwners: string[] = [];
  const registrations: Array<{ options: unknown; component: unknown }> = [];
  const effectLabels: string[] = [];
  let dictionaries: unknown;

  const dispose = (): void => {};
  const ctx = {
    effect(effect: () => void | (() => void), label: string): void {
      effectLabels.push(label);
      effect();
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

  apply(ctx);

  expect(registeredOwners).toEqual(['conversation.chat.markdown.fence']);
  expect(registrations).toHaveLength(1);
  expect(registrations[0]?.options).toEqual({
    name: 'conversation.chat.markdown.fence',
    id: 'mermaid',
    key: 'mermaid',
    locale: NS,
  });
  expect(typeof registrations[0]?.component).toBe('function');
  expect(dictionaries).toEqual({ en, zh });
  expect(effectLabels).toEqual(['mermaid: dictionaries']);
});
