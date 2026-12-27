/**
 * Browser half of @dshai/mermaid.
 *
 * Registers a `mermaid` layer in Chat's language-keyed Markdown fence slot.
 * The layer renders settled Mermaid fences as SVG and leaves streaming or
 * unrenderable fences as the ordinary code block.
 */
import type { ComponentType, ReactNode } from 'react';

import { MermaidFence } from './MermaidFence.js';
import type { DocumentPortal, ThemeSelector } from './MermaidFence.js';
import type { DiagramFileActions } from './diagram-download.js';
import { createMermaidLoader } from './mermaid-runtime.js';
import { en, NS, zh } from './messages.js';
import type { MessageKey } from './messages.js';

/** The parts of the fence slot's props this layer needs. */
interface MermaidFenceLayerProps {
  readonly code: string;
  readonly streaming: boolean;
  readonly children?: ReactNode;
  readonly t: (key: MessageKey) => string;
  readonly useTheme: ThemeSelector;
  readonly useDocumentPortal?: () => DocumentPortal;
}

interface SlotRegistrationOptions {
  name: string;
  id: string;
  key: string;
  locale: string;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  get(name: 'fileActions'): DiagramFileActions | undefined;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<MermaidFenceLayerProps>): () => void;
  };
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'theme'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'mermaid: dictionaries');
  const loader = createMermaidLoader();

  function MermaidFenceLayer(props: MermaidFenceLayerProps) {
    return <MermaidFence {...props} load={loader.load} resolveFileActions={() => ctx.get('fileActions')} />;
  }

  ctx.slots.inject('conversation.chat.markdown.fence', () =>
    ctx.slots.register(
      {
        name: 'conversation.chat.markdown.fence',
        id: 'mermaid',
        key: 'mermaid',
        locale: NS,
      },
      MermaidFenceLayer,
    ),
  );
}
