/**
 * Browser half of __PACKAGE_NAME__.
 *
 * This source compiles to `lib/client.js`, which the Web/Desktop page loads as
 * a classic script. It registers one lazy module under the package name. Keep
 * module-level code free of side effects: `apply` runs when the module
 * materializes, with `ctx` bound to the Client context.
 *
 * Imports kept external for the page's shared module table are the baseline
 * (React, ReactDOM, and TanStack Virtual, including their subpaths) plus any
 * entries listed in `dsh.client.external`. Other npm imports are bundled into
 * `lib/client.js`; declare any missing types beside it under `src/client/`.
 *
 * CSS imports are bundled: `./styles.css` is global, and a `.module.css`
 * import returns a class map with scoped names. Images and fonts imported
 * from CSS or TSX are inlined as data URLs.
 */
import type { ComponentType } from 'react';

interface SlotRegistrationOptions {
  name: string;
  id?: string;
  order?: number;
  locale?: string;
  label?: () => string;
}

interface ClientContext {
  slots: {
    inject(owner: string, callback: () => void | (() => void)): () => void;
    register(options: SlotRegistrationOptions, component: ComponentType): () => void;
  };
}

/**
 * A small pill under the composer. It uses inherited colors instead of
 * theme tokens so it stays readable in both themes; a real plugin should
 * use the `--dsw-alias-*` tokens of the surface it renders into.
 */
function Badge() {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        margin: '4px 0',
        padding: '1px 8px',
        border: '1px solid currentColor',
        borderRadius: 999,
        fontSize: 11,
        lineHeight: 1.6,
        opacity: 0.55,
        pointerEvents: 'none',
      }}
    >
      {'__TITLE__'}
    </span>
  );
}

/** Services this module needs before it is applied. */
export const inject = ['slots'];

export function apply(ctx: ClientContext): void {
  // `slots.inject` re-registers the callback whenever the owning slot
  // declaration changes; every registration it makes is disposed with it.
  ctx.slots.inject('conversation.composer.dock', () =>
    ctx.slots.register(
      {
        name: 'conversation.composer.dock',
        id: '__SLUG__',
        order: 100,
      },
      Badge,
    ),
  );
}
