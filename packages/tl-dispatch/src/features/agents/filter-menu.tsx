import { Button } from "@legion/ui/components/button";
import { Count } from "@legion/ui/components/count";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { ListFilterIcon, ServerIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useRegisterCommands } from "@/commands/use-register-commands";

/** A host the menu offers, with how many live agents run on it. */
export interface HostOption {
  host: string;
  count: number;
}

const useFilterActions = defineActions(appCatalog, "agents", (open: () => void) => ({
  filter: { run: open },
}));

/**
 * The Agents header's Filter menu, as Linear's: it lists the fields to filter by, Machine for
 * now, and Machine lists every host with its live agents, each ticked while the filter names it.
 * A tick adds the host and another removes it, and the menu stays open for the next; `onChange`
 * gets the hosts named after each. F opens it.
 */
export function AgentsFilterMenu({
  hosts,
  selected,
  onChange,
}: {
  hosts: readonly HostOption[];
  selected: readonly string[];
  onChange: (hosts: readonly string[]) => void;
}): ReactNode {
  const [open, setOpen] = useState(false);
  // The field whose values the menu lists; none lists the fields.
  const [field, setField] = useState<"machine" | undefined>(undefined);
  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setField(undefined);
  };
  useRegisterCommands(
    appCatalog,
    "agents",
    useFilterActions(() => show(true))
  );
  return (
    <DropdownMenu onOpenChange={show} open={open}>
      <HotkeyTooltip commandId="agents.filter">
        <DropdownMenuTrigger render={<Button data-hit-area size="sm" variant="ghost" />}>
          <ListFilterIcon aria-hidden data-icon="inline-start" />
          Filter
        </DropdownMenuTrigger>
      </HotkeyTooltip>
      <DropdownMenuContent align="end" className="min-w-56">
        {field === undefined ? (
          <DropdownMenuItem closeOnClick={false} onClick={() => setField("machine")}>
            <ServerIcon aria-hidden />
            Machine
          </DropdownMenuItem>
        ) : (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Machine</DropdownMenuLabel>
            {hosts.map(({ host, count }) => (
              <DropdownMenuCheckboxItem
                checked={selected.includes(host)}
                key={host}
                onCheckedChange={(ticked) =>
                  onChange(
                    ticked ? [...selected, host] : selected.filter((other) => other !== host)
                  )
                }
              >
                <span className="min-w-0 flex-1 truncate">{host}</span>
                <Count value={count} />
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
