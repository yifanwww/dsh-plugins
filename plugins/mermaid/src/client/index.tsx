/**
 * Browser half of @dshai/mermaid.
 *
 * Registers a `mermaid` layer in Chat's language-keyed Markdown fence slot.
 * The layer renders settled Mermaid fences as SVG and leaves streaming or
 * unrenderable fences as the ordinary code block.
 */
import { useSyncExternalStore, type ComponentType, type ReactNode } from 'react';

import { BUNDLE_NAME, SETTINGS_SLOT } from './constants.js';
import { MermaidFence } from './MermaidFence.js';
import type { DocumentPortal, ThemeSelector } from './MermaidFence.js';
import type { DiagramFileActions } from './diagram-download.js';
import { createMermaidLoader } from './mermaid-runtime.js';
import { en, NS, zh } from './messages.js';
import type { MessageKey } from './messages.js';
import { createSettingsForm } from './settings-form.js';
import { createSettingsStore } from './settings.js';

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
  id?: string;
  key?: string;
  locale?: string;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  get(name: 'fileActions'): DiagramFileActions | undefined;
  locale: {
    register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void;
  };
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register<Props extends object>(options: SlotRegistrationOptions, component: ComponentType<Props>): () => void;
  };
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'theme'];

export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'mermaid: dictionaries');
  const loader = createMermaidLoader();
  const settings = createSettingsStore();
  void settings.load();

  ctx.effect(() => {
    const refresh = (): void => {
      void settings.load();
    };
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
    };
  }, 'mermaid: settings refresh');

  function MermaidFenceLayer(props: MermaidFenceLayerProps) {
    const theme = useSyncExternalStore(
      settings.subscribe,
      () => settings.getSnapshot().config.theme,
      () => settings.getSnapshot().config.theme,
    );
    return (
      <MermaidFence {...props} theme={theme} load={loader.load} resolveFileActions={() => ctx.get('fileActions')} />
    );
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

  ctx.slots.inject(SETTINGS_SLOT, () =>
    ctx.slots.register({ name: SETTINGS_SLOT, key: BUNDLE_NAME, locale: NS }, createSettingsForm(settings)),
  );
}
