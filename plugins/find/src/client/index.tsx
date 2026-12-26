import type { ComponentType } from 'react';
import { FindController } from './controller.js';
import { FindOverlay } from './FindOverlay.js';
import type { FindOverlayProps } from './FindOverlay.js';
import { en, NS, zh } from './messages.js';

interface SlotRegistrationOptions {
  name: 'shell.overlay';
  id: string;
  order?: number;
  locale?: string;
  inject?: () => { find: FindController };
}

interface ClientContext {
  effect(effect: () => void | (() => void), label: string): void;
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType<FindOverlayProps>): () => void;
  };
  locale: {
    register(namespace: string, dictionaries: { en: Record<string, string>; zh: Record<string, string> }): () => void;
  };
}

/** Services this module needs before it is applied. */
export const inject = ['slots', 'locale'];

export function apply(ctx: ClientContext): void {
  const controller = new FindController(document, window);
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'find: dictionaries');
  ctx.effect(
    () => () => {
      controller.dispose();
    },
    'find: controller',
  );
  ctx.slots.inject('shell.overlay', () =>
    ctx.slots.register(
      {
        name: 'shell.overlay',
        id: 'find',
        order: 10,
        locale: NS,
        inject: () => ({ find: controller }),
      },
      FindOverlay,
    ),
  );
}
