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
import { Input } from "@legion/ui/components/input";
import { Text } from "@legion/ui/components/text";
import { CircleDotIcon, ListFilterIcon, type LucideIcon, ServerIcon, TagIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  AGENT_FILTER_FIELDS,
  type AgentFilterField,
  type AgentFilterOptions,
  type AgentFilters,
} from "@/data/agent-filters";

/** A field's values past this many get a box that narrows them, as upstream's forty machines
 *  cannot be read in a list that does not search. */
const NARROW_PAST = 7;

const ICONS: Record<AgentFilterField, LucideIcon> = {
  group: CircleDotIcon,
  machine: ServerIcon,
  role: TagIcon,
};

const useFilterActions = defineActions(appCatalog, "agents", (open: () => void) => ({
  filter: { run: open },
}));

/** One field's values, each ticked while the filter names it, under a box that narrows a long
 *  list by what is typed in it. */
function FieldValues({
  field,
  options,
  filters,
  onChange,
}: {
  field: (typeof AGENT_FILTER_FIELDS)[number];
  options: AgentFilterOptions;
  filters: AgentFilters;
  onChange: (filters: AgentFilters) => void;
}): ReactNode {
  const [narrow, setNarrow] = useState("");
  const offered = options[field.field];
  const words = narrow.trim().toLowerCase();
  const shown = offered.filter((option) => option.label.toLowerCase().includes(words));
  const picked = field.of(filters);
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{field.name}</DropdownMenuLabel>
      {offered.length > NARROW_PAST ? (
        <div className="px-1 pb-1">
          <Input
            aria-label={`Narrow the ${field.name.toLowerCase()} list`}
            // The menu's type-ahead would take a typed character; arrows and Escape still reach it.
            onKeyDown={(event) => {
              if (event.key.length === 1) event.stopPropagation();
            }}
            onChange={(event) => setNarrow(event.target.value)}
            placeholder={`${field.name}…`}
            value={narrow}
          />
        </div>
      ) : null}
      {shown.length === 0 ? (
        <Text className="px-2 py-1.5" render={<p />} size="caption" tone="muted">
          No {field.name.toLowerCase()} matches that.
        </Text>
      ) : null}
      {shown.map(({ value, label, count }) => (
        <DropdownMenuCheckboxItem
          checked={picked.includes(value)}
          key={value}
          onCheckedChange={(ticked) =>
            onChange(
              field.with(
                filters,
                ticked ? [...picked, value] : picked.filter((other) => other !== value)
              )
            )
          }
        >
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <Count value={count} />
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuGroup>
  );
}

/**
 * The Agents header's Filter menu, as Linear's: it lists the fields, Group, Machine and Role, and
 * a field lists its values with how many live agents each holds, each ticked while the filter
 * names it. A tick adds the value and another removes it, and the menu stays open for the next;
 * `onChange` gets the filters after each. F opens it.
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
  // The field whose values the menu lists; none lists the fields.
  const [field, setField] = useState<AgentFilterField | undefined>(undefined);
  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setField(undefined);
  };
  useRegisterCommands(
    appCatalog,
    "agents",
    useFilterActions(() => show(true))
  );
  const chosen = AGENT_FILTER_FIELDS.find((entry) => entry.field === field);
  return (
    <DropdownMenu onOpenChange={show} open={open}>
      <HotkeyTooltip commandId="agents.filter">
        <DropdownMenuTrigger render={<Button data-hit-area size="sm" variant="ghost" />}>
          <ListFilterIcon aria-hidden data-icon="inline-start" />
          Filter
        </DropdownMenuTrigger>
      </HotkeyTooltip>
      <DropdownMenuContent align="end" className="min-w-56">
        {chosen === undefined ? (
          AGENT_FILTER_FIELDS.map((entry) => {
            const Icon = ICONS[entry.field];
            return (
              <DropdownMenuItem
                closeOnClick={false}
                key={entry.field}
                onClick={() => setField(entry.field)}
              >
                <Icon aria-hidden />
                <span className="min-w-0 flex-1">{entry.name}</span>
                {/* How many of its values are picked, which the chips under the header name. */}
                <Count aria-hidden value={entry.of(filters).length} />
              </DropdownMenuItem>
            );
          })
        ) : (
          <FieldValues field={chosen} filters={filters} onChange={onChange} options={options} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
