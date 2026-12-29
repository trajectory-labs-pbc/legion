import { DropdownMenuItem } from "@legion/ui/ui/dropdown-menu";

import type { CommandId } from "./app-catalog";
import { commandStore } from "./command-store";
import { useCommand } from "./use-command";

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
