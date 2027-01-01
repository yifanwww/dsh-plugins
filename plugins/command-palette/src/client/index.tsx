/**
 * Browser half of @dshai/command-palette.
 *
 * Registers the palette shortcut, its locale dictionaries and one root-scoped
 * overlay. Session search is implemented with its own Desktop shortcut; the
 * command-search shortcut and leading `>` switch remain planned.
 */
import type { ComponentType } from 'react';
import {
  CommandPaletteOverlay,
  type CommandPaletteOverlayInjected,
  type CommandPaletteOverlayProps,
} from './CommandPaletteOverlay.js';
import { en, NS, zh, type PaletteMessageKey, type PaletteTranslate } from './messages.js';
import { PaletteController } from './palette-controller.js';
import type { SessionSearchClient } from './types.js';

interface ShortcutResolution {
  readonly status: 'handled' | 'blocked' | 'pass';
  readonly run?: () => void;
  readonly reason?: string;
}

interface ShortcutCommand {
  readonly id: string;
  readonly label: () => string;
  readonly aliases: readonly string[];
  readonly defaults: Readonly<
    Record<string, Readonly<{ readonly code: string; readonly modifiers: readonly string[] }>>
  >;
  readonly regions: readonly string[];
  readonly modals: readonly string[];
  resolve(context: { readonly modal: string | null }): ShortcutResolution;
}

interface SlotRegistrationOptions {
  readonly name: 'shell.overlay';
  readonly id: string;
  readonly order?: number;
  readonly locale?: string;
  readonly inject: () => CommandPaletteOverlayInjected;
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<CommandPaletteOverlayProps>): () => void;
  };
  locale: {
    register(
      namespace: string,
      dictionaries: { en: Record<PaletteMessageKey, string>; zh: Record<PaletteMessageKey, string> },
    ): () => void;
    bind(namespace: string): PaletteTranslate;
  };
  shortcuts: {
    register(command: ShortcutCommand): () => void;
  };
  sessions: SessionSearchClient;
  uiWorkspace: {
    openSession(sessionId: string): void;
  };
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale', 'shortcuts', 'sessions', 'uiWorkspace'];

export function apply(ctx: ClientContext): void {
  const palette = new PaletteController();
  const t = ctx.locale.bind(NS);
  const sessions = ctx.sessions;
  const uiWorkspace = ctx.uiWorkspace;

  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'command-palette: dictionaries');
  ctx.effect(
    () => () => {
      palette.dispose();
    },
    'command-palette: controller',
  );

  ctx.effect(
    () =>
      ctx.shortcuts.register({
        id: 'palette.searchSessions',
        label: () => t('sessionSearchOpen'),
        aliases: ['command palette', 'session search', 'quick open'],
        defaults: {
          'desktop:macos': { code: 'KeyK', modifiers: ['primary', 'shift'] },
          'desktop:windows': { code: 'KeyK', modifiers: ['primary', 'shift'] },
          'desktop:linux': { code: 'KeyK', modifiers: ['primary', 'shift'] },
        },
        regions: ['page', 'editable'],
        modals: ['commandPalette'],
        resolve: (context) => {
          if (palette.getSnapshot().open) {
            return { status: 'handled', run: () => palette.close() };
          }
          if (context.modal !== null) {
            return { status: 'blocked', reason: t('blockedDialog') };
          }
          return {
            status: 'handled',
            run: () => {
              palette.open();
            },
          };
        },
      }),
    'command-palette: shortcut',
  );

  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      {
        name: 'shell.overlay',
        id: 'command-palette',
        order: 20,
        locale: NS,
        inject: () => ({
          palette,
          sessions,
          openSession: (sessionId) => {
            uiWorkspace.openSession(sessionId);
          },
        }),
      },
      CommandPaletteOverlay,
    ),
  );
}
