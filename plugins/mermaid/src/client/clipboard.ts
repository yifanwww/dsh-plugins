/**
 * Text clipboard writes for Mermaid source.
 *
 * Prefer the async Clipboard API and fall back to `execCommand('copy')` when
 * that API is missing (insecure contexts, jsdom) or refuses the write. The
 * fallback replaces the page selection and succeeds only while the triggering
 * user gesture's transient activation is still valid.
 */

async function writeWithClipboardApi(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return false;
  }
  return true;
}

/**
 * Write Mermaid source to the clipboard.
 * @param text - the exact source to place on the clipboard.
 * @returns true only when the host accepted the write.
 */
export async function writeClipboardText(text: string): Promise<boolean> {
  if (typeof navigator.clipboard?.writeText === 'function') {
    if (await writeWithClipboardApi(text)) return true;
  }
  const exec = typeof document.execCommand === 'function' ? document.execCommand.bind(document) : undefined;
  if (exec === undefined) return false;
  // Selecting the textarea moves focus; return it so a keyboard user stays on the copy control.
  const focused = document.activeElement;
  const element = document.createElement('textarea');
  element.value = text;
  element.setAttribute('readonly', '');
  element.style.position = 'fixed';
  element.style.left = '-9999px';
  try {
    document.body.appendChild(element);
    element.select();
    return exec('copy');
  } catch {
    return false;
  } finally {
    element.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
