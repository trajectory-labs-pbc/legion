import { CircleDotIcon, type LucideIcon, ServerIcon, TagIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  AGENT_FILTER_FIELDS,
  type AgentFilterField,
  type AgentFilterOptions,
  type AgentFilters,
} from "@/data/agent-filters";
import { FilterMenu } from "@/parts/filter-menu";

const ICONS: Record<AgentFilterField, LucideIcon> = {
  group: CircleDotIcon,
  machine: ServerIcon,
  role: TagIcon,
};

const useFilterActions = defineActions(appCatalog, "agents", (open: () => void) => ({
  filter: { run: open },
}));

/**
 * The Agents header's Filter menu: it lists the fields, Group, Machine and Role, and a field lists
 * its values with how many live agents each holds, each ticked while the filter names it.
 * `onChange` gets the filters after each tick. F opens it.
 */
export function AgentsFilterMenu({
  options,
  filters,
  onChange,
}: {
  options: AgentFilterOptions;
  filters: AgentFilters;
  onChange: (filters: AgentFilters) => void;
}): ReactNode {
  const [open, setOpen] = useState(false);
  useRegisterCommands(
    appCatalog,
    "agents",
    useFilterActions(() => setOpen(true))
  );
  return (
    <FilterMenu
      commandId="agents.filter"
      fields={AGENT_FILTER_FIELDS.map((entry) => ({
        id: entry.field,
        name: entry.name,
        icon: ICONS[entry.field],
        options: options[entry.field],
        picked: entry.of(filters),
      }))}
      onOpenChange={setOpen}
      onPick={(id, values) => {
        const entry = AGENT_FILTER_FIELDS.find((field) => field.field === id);
        if (entry !== undefined) onChange(entry.with(filters, values));
      }}
      open={open}
    />
  );
}
