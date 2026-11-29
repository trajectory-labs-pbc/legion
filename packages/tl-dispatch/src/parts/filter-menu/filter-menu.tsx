import { Button } from "@legion/ui/components/button";
import { Count } from "@legion/ui/components/count";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { Input } from "@legion/ui/components/input";
import { Text } from "@legion/ui/components/text";
import { ListFilterIcon, type LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { CommandId } from "@/commands/app-catalog";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";

/** A field's values past this many get a box that narrows them, as forty machines or a window's
 *  sessions cannot be read in a list that does not search. */
const NARROW_PAST = 7;

/** One value a field offers: what the address writes, what a person reads, and how many records
 *  it holds. */
export interface FilterOption {
  readonly value: string;
  readonly label: string;
  readonly count: number;
}

/** A field of the menu: its name and icon, the values it offers and the values picked. */
export interface FilterField {
  readonly id: string;
  readonly name: string;
  readonly icon: LucideIcon;
  readonly options: readonly FilterOption[];
  readonly picked: readonly string[];
}

/** A command the menu holds under its fields, such as one that edits what a field offers. */
export interface FilterAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly onSelect: () => void;
}

/** One field's values, each ticked while it is picked, under a box that narrows a long list by
 *  what is typed in it. A menu of the page's own can list a field's values with it too. */
export function FilterValues({
  field,
  onPick,
}: {
  field: FilterField;
  onPick: (values: readonly string[]) => void;
}): ReactNode {
  const [narrow, setNarrow] = useState("");
  const words = narrow.trim().toLowerCase();
  const shown = field.options.filter((option) => option.label.toLowerCase().includes(words));
  const { picked } = field;
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{field.name}</DropdownMenuLabel>
      {field.options.length > NARROW_PAST ? (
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
            onPick(ticked ? [...picked, value] : picked.filter((other) => other !== value))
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
 * A header's Filter menu, as Linear's: it lists the fields, and a field lists its values with how
 * many records each holds, each ticked while it is picked. A tick adds the value and another
 * removes it, and the menu stays open for the next; `onPick` gets the field's values after each.
 * The page may hold it open (`open`, `onOpenChange`), as a key that opens it does, and names that
 * key's command (`commandId`) for the trigger's tooltip. `actions` sit under the fields, and one
 * closes the menu as it runs.
 */
export function FilterMenu({
  fields,
  actions = [],
  onPick,
  open,
  onOpenChange,
  commandId,
}: {
  fields: readonly FilterField[];
  actions?: readonly FilterAction[];
  onPick: (id: string, values: readonly string[]) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  commandId?: CommandId;
}): ReactNode {
  const [ownOpen, setOwnOpen] = useState(false);
  const shown = open ?? ownOpen;
  // The field whose values the menu lists; none lists the fields.
  const [fieldId, setFieldId] = useState<string | undefined>(undefined);
  const show = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
    if (!next) setFieldId(undefined);
  };
  const chosen = fields.find((field) => field.id === fieldId);
  const trigger = (
    <DropdownMenuTrigger render={<Button data-hit-area size="sm" variant="ghost" />}>
      <ListFilterIcon aria-hidden data-icon="inline-start" />
      Filter
    </DropdownMenuTrigger>
  );
  return (
    <DropdownMenu onOpenChange={show} open={shown}>
      {commandId === undefined ? (
        trigger
      ) : (
        <HotkeyTooltip commandId={commandId}>{trigger}</HotkeyTooltip>
      )}
      <DropdownMenuContent align="end" className="min-w-56">
        {chosen === undefined ? (
          <>
            {fields.map((field) => {
              const Icon = field.icon;
              return (
                <DropdownMenuItem
                  closeOnClick={false}
                  key={field.id}
                  onClick={() => setFieldId(field.id)}
                >
                  <Icon aria-hidden />
                  <span className="min-w-0 flex-1">{field.name}</span>
                  {/* How many of its values are picked, which the chips under the header name. */}
                  <Count aria-hidden value={field.picked.length} />
                </DropdownMenuItem>
              );
            })}
            {actions.length === 0 ? null : <DropdownMenuSeparator />}
            {actions.map(({ label, icon: Icon, onSelect }) => (
              <DropdownMenuItem key={label} onClick={onSelect}>
                <Icon aria-hidden />
                {label}
              </DropdownMenuItem>
            ))}
          </>
        ) : (
          <FilterValues field={chosen} onPick={(values) => onPick(chosen.id, values)} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
