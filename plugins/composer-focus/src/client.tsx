/**
 * Browser half of dsh-plugin-composer-focus.
 *
 * This source compiles to `lib/client.js`, which the Web/Desktop page loads as
 * a classic script. It registers one lazy module under the package name.
 *
 * One document keydown listener returns the keyboard to the session's message
 * input when the user starts typing on a surface that does not already own the
 * key. The default action is left alone, so the first character lands in the
 * editor that just gained focus.
 *
 * This half needs neither React nor another Client package: every service it
 * uses arrives through `inject`.
 */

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
  effect(effect: () => void | (() => void), label: string): void;
  conversation: {
    input: {
      for(ctx: unknown): SessionInput | undefined;
    };
  };
  uiSession: {
    adapter: {
      current: {
        getSnapshot(): SessionBinding;
      };
    };
  };
  get(name: 'layout'):
    | {
        panelInfo?: {
          getSnapshot?: () => LayoutPanelInfo | undefined;
        };
      }
    | undefined;
}

/**
 * Surfaces that already own typed keys: text entry and widgets whose
 * letters drive a typeahead. Page-level buttons and links are deliberately
 * absent — Space and Enter activate them, and neither key reaches this
 * guard.
 */
const TYPING_SURFACES = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="textbox"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[role="tree"]',
  '[role="grid"]',
  '.xterm',
].join(', ');

/** Modal layers; Settings, the shortcut recorder, and drawers all carry one. */
const MODAL_LAYERS = '[data-shortcut-modal], [aria-modal="true"]';

/**
 * Whether one keydown would produce text.
 *
 * Space stays a page-scroll key, so only a visible character counts. The
 * first keystroke of an input-method composition arrives as `Process`
 * (`keyCode` 229) before `compositionstart`; redirecting that key is the
 * only chance to move the composition into the composer.
 *
 * @param event - document keydown.
 * @returns whether the key starts typed input.
 */
function startsTyping(event: KeyboardEvent): boolean {
  if (event.key === 'Process' || event.keyCode === 229) return true;
  return typeof event.key === 'string' && event.key.length === 1 && event.key !== ' ';
}

/** Whether an event target supports the `closest` selector lookup. */
function hasClosest(node: EventTarget | null | undefined): node is Element {
  return node != null && 'closest' in node && typeof node.closest === 'function';
}

/**
 * Resolve the deepest element of a key event's composed path.
 *
 * `composedPath()` reports the real target inside a shadow root; the
 * `closest` duck check skips the Window and Document tails.
 *
 * @param event - document keydown.
 * @returns the target element, or null when the path has none.
 */
function eventElement(event: KeyboardEvent): Element | null {
  const path = typeof event.composedPath === 'function' ? event.composedPath() : [event.target];
  return path.find(hasClosest) ?? null;
}

/**
 * Move the keyboard into a Session input without letting a stale editor
 * break the document-level keydown.
 *
 * @param input - the Session input facade to focus.
 */
function focusInput(input: SessionInput): void {
  try {
    input.focus();
  } catch (error) {
    console.error('composer-focus: focusing the message input failed', error);
  }
}

/**
 * Resolve the input facade of the Session the main view displays.
 *
 * `uiSession.adapter.current` is the main-view Session binding: its `key`
 * is the Session id and its `ctx` is that Session's own scope, which is
 * what `conversation.input.for()` addresses. The SessionInput face is the
 * same one the composer and the command popup use, and `focus()` restores
 * the caret the editor last held.
 *
 * @param ctx - Client context carrying `uiSession` and `conversation`.
 * @returns the current Session's input facade, absent without a Session.
 */
function mainSessionInput(ctx: ClientContext): SessionInput | undefined {
  const binding = ctx.uiSession.adapter.current.getSnapshot();
  if (binding.ctx === undefined) return undefined;
  return ctx.conversation.input.for(binding.ctx);
}

/**
 * Focus the displayed Session's input when the user starts typing on a
 * surface that does not own the key.
 *
 * The default action is left alone on purpose: Chromium chooses the text
 * insertion target after the keydown handlers, so the character lands in
 * the editor that just received focus. Re-inserting it through `setDraft`
 * would replace the whole draft and drop its chips, quotes, and undo
 * history.
 *
 * @param ctx - client context carrying `uiSession`, `conversation`, `layout`.
 * @param event - document keydown.
 */
function focusWhenTyping(ctx: ClientContext, event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing || event.repeat) return;
  // Shift and CapsLock legitimately produce characters; the other modifiers
  // belong to shortcuts, including AltGr's Ctrl+Alt pairs.
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (!startsTyping(event)) return;
  const target = eventElement(event);
  if (target !== null && target.closest(TYPING_SURFACES) !== null) return;
  const document = window.document;
  if (typeof document?.querySelector === 'function' && document.querySelector(MODAL_LAYERS) !== null) return;
  // A global main panel (Settings, Plugins, …) replaces the Conversation, so
  // its composer is not mounted to receive focus.
  const layout = ctx.get('layout');
  const panel = layout?.panelInfo?.getSnapshot?.()?.activePanelId;
  if (panel !== undefined && panel !== null) return;
  let input: SessionInput | undefined;
  try {
    input = mainSessionInput(ctx);
  } catch (error) {
    console.error('composer-focus: cannot resolve the message input', error);
    return;
  }
  if (input !== undefined) focusInput(input);
}

/** Services this module needs before it is applied. */
export const inject = ['conversation', 'uiSession'];

export function apply(ctx: ClientContext): void {
  // Bubble phase and registered after the app's shortcut dispatcher: a
  // key a command already consumed has called preventDefault by now, and
  // local controls keep the first refusal.
  ctx.effect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      focusWhenTyping(ctx, event);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, 'composer-focus: type to focus');
}
