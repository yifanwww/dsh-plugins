import { expect, test, vi } from 'vitest';

import { apply } from '../index.js';
import type { HostContext } from '../index.js';

test('tells the agent that fenced mermaid diagrams render inline', () => {
  let section: Parameters<HostContext['systemPrompt']['section']>[0] | undefined;
  const promptDispose = vi.fn();
  const labels: string[] = [];
  const disposers: Array<() => void> = [];
  const ctx: HostContext = {
    webServer: {
      register: () => vi.fn(),
    },
    systemPrompt: {
      section(value) {
        section = value;
        return promptDispose;
      },
    },
    effect(effect, label) {
      labels.push(label);
      disposers.push(effect());
    },
  };

  apply(ctx);

  expect(section).toMatchObject({
    name: 'plugin:mermaid',
    order: 9100,
    text: 'Prefer a Mermaid diagram over prose or ASCII art whenever the answer involves steps, flows, architecture, relationships, hierarchies, states, or other connected structure. Include one proactively as a fenced `mermaid` code block, even if the user did not ask for a diagram; DSH renders it inline once the reply settles. Use the exact language tag `mermaid`.',
    retirement: 'Mermaid diagram rendering is no longer available; `mermaid` fences remain ordinary code blocks.',
  });
  expect(labels).toContain('mermaid: agent guidance');
  expect(disposers).toContain(promptDispose);
});
