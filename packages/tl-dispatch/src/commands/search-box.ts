import { DIALOG_SCOPE } from "@/upstream/keys";

import { commandStore } from "./command-store";
import { appStack } from "./engine-stack";

/** Moves the focus to the page's search box, which registers `focus-search`; false where the
 *  page has none, or where an overlay covers it, as the navigation drawer does. */
export function focusSearchBox(): boolean {
  if (appStack.now().liveScopes().includes(DIALOG_SCOPE)) return false;
  if (commandStore.view("search-box.focus-search") === undefined) return false;
  return commandStore.run("search-box.focus-search");
}
