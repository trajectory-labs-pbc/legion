import type { KeySteps } from "@legion/ui/ui/kbd";
import { useSyncExternalStore } from "react";

import { appCatalog, type CommandId } from "./app-catalog";
import { type CommandView, commandStore } from "./command-store";
import { appStack, keysReach } from "./engine-stack";
import { ariaKeyShortcuts, chipsOf } from "./key-chips";

export function useCommand(id: CommandId): CommandView | undefined {
  return useSyncExternalStore(commandStore.subscribe, () => commandStore.view(id));
}

function useKeysReach(id: CommandId): boolean {
  return useSyncExternalStore(appStack.subscribe, () =>
    keysReach(appCatalog, appCatalog.command(id), appStack)
  );
}

export function useCommandShortcut(id: CommandId): KeySteps | null {
  const view = useCommand(id);
  const reaches = useKeysReach(id);
  if (view === undefined || !reaches || !view.enabled) return null;
  const first = view.command.keys?.[0];
  return first === undefined ? null : chipsOf(first);
}

export function useAriaKeyShortcuts(id: CommandId): string | undefined {
  const view = useCommand(id);
  const chips = useCommandShortcut(id);
  return view === undefined || chips === null
    ? undefined
    : ariaKeyShortcuts(view.command.keys ?? []);
}
