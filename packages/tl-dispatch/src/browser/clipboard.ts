/** Puts `text` on the clipboard; says whether the browser took it. The one writer of the
 *  clipboard (VA5): the copy toast reads its answer (`src/parts/toasts`). */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Refused, or no clipboard: off a secure origin, or without the page's focus.
    return false;
  }
}
