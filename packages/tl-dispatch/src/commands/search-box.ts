import { DIALOG_SCOPE } from "@/upstream/keys";

import { commandStore } from "./command-store";
import { appStack } from "./engine-stack";

export function focusSearchBox(): boolean {
  if (appStack.now().liveScopes().includes(DIALOG_SCOPE)) return false;
  if (commandStore.view("search-box.focus-search") === undefined) return false;
  return commandStore.run("search-box.focus-search");
}
