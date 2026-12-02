import { DIALOG_SCOPE } from "@/upstream/keys";

import { appStack } from "./engine-stack";

/** The mark of a list's search box, which `/` moves the focus to. A page draws one at most:
 *  each box registers the `search-box` commands, which the command store mounts once. */
export const SEARCH_BOX = "data-search-box";

/** Moves the focus to the page's search box; false where the page has none, where an overlay
 *  covers it, as the navigation drawer does, or where the box cannot take the focus. */
export function focusSearchBox(): boolean {
  if (appStack.now().liveScopes().includes(DIALOG_SCOPE)) return false;
  const box = document.querySelector<HTMLElement>(`[${SEARCH_BOX}]`);
  box?.focus();
  return box !== null && document.activeElement === box;
}
