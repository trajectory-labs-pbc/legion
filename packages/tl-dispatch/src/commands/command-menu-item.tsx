import { DropdownMenuItem } from "@legion/ui/components/dropdown-menu";

import type { CommandId } from "./app-catalog";
import { commandStore } from "./command-store";
import { useCommand } from "./use-command";

/**
 * A menu item for one command, while it is mounted: its label, icon and gate come from the
 * catalog, and a click runs what its key runs. A closed command stays in the menu, greyed.
 */
export function CommandMenuItem({ commandId }: { commandId: CommandId }) {
  const view = useCommand(commandId);
  if (view === undefined) return null;
  const Icon = view.command.icon;
  return (
    <DropdownMenuItem disabled={!view.enabled} onClick={() => commandStore.run(commandId)}>
      {Icon === undefined ? null : <Icon aria-hidden data-icon="inline-start" />}
      {view.label}
    </DropdownMenuItem>
  );
}
