/**
 * Call `onReturn` when the page becomes visible and focused again.
 *
 * `focus` covers switching back from another application such as a terminal.
 * `visibilitychange` covers minimizing the window or returning to a browser
 * tab. Returns a disposer for both listeners.
 */
export function onWindowReturn(onReturn: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {};
  const handler = (): void => {
    if (document.visibilityState !== 'visible' || !document.hasFocus()) return;
    onReturn();
  };
  window.addEventListener('focus', handler);
  document.addEventListener('visibilitychange', handler);
  return () => {
    window.removeEventListener('focus', handler);
    document.removeEventListener('visibilitychange', handler);
  };
}
