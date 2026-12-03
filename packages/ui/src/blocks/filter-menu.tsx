import { type ReactElement, type ReactNode, useState } from "react";

import { Count } from "#registry/legion/ui/count";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuEmpty,
  DropdownMenuFilter,
  DropdownMenuInput,
  DropdownMenuItem,
  DropdownMenuList,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "#registry/legion/ui/dropdown-menu";
import { Text } from "#registry/legion/ui/text";

/** One value a field filters by, with how many rows it holds. */
interface FilterMenuValue {
  value: string;
  label: string;
  count: number;
}

/** One field of the picker and its values. */
interface FilterMenuField {
  id: string;
  label: string;
  /** In the picker's order. */
  values: readonly FilterMenuValue[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  /** Said when no value matches the search, or while the values load. */
  emptyMessage: string;
  /** Said in place of the values when they could not be read. */
  error?: string;
  /** Runs when the field's values open, so a caller can read them only then. */
  onOpen?: () => void;
}

/** A field's values: the ones with no rows fold under one row, unless selected or searched for. */
function FieldValues({ field }: { field: FilterMenuField }) {
  const [query, setQuery] = useState("");
  const [unfolded, setUnfolded] = useState(false);
  const empty = (value: FilterMenuValue) =>
    value.count === 0 && !field.selected.includes(value.value);
  const folds = !unfolded && query.trim() === "";
  const shown = folds ? field.values.filter((value) => !empty(value)) : field.values;
  const folded = field.values.length - shown.length;
  const toggle = (value: string, checked: boolean) =>
    field.onChange(
      checked ? [...field.selected, value] : field.selected.filter((chosen) => chosen !== value)
    );
  return (
    <DropdownMenuFilter onValueChange={setQuery} value={query}>
      <DropdownMenuSub
        onOpenChange={(open) => {
          if (open) field.onOpen?.();
        }}
      >
        <DropdownMenuSubTrigger label={field.label}>{field.label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="w-64">
          <DropdownMenuInput
            aria-label={`Search ${field.label.toLowerCase()}`}
            placeholder="Filter…"
          />
          {field.error === undefined ? null : (
            <Text className="px-2 py-1.5" render={<p />} role="alert" tone="muted">
              {field.error}
            </Text>
          )}
          <DropdownMenuList>
            {shown.map((value) => (
              <DropdownMenuCheckboxItem
                aria-label={
                  value.count === 0
                    ? value.label
                    : `${value.label}, ${value.count} ${value.count === 1 ? "row" : "rows"}`
                }
                checked={field.selected.includes(value.value)}
                key={value.value}
                label={value.label}
                onCheckedChange={(checked) => toggle(value.value, checked)}
              >
                <span className="min-w-0 truncate">{value.label}</span>
                <Count className="ms-auto" value={value.count} />
              </DropdownMenuCheckboxItem>
            ))}
            {folded > 0 ? (
              <DropdownMenuItem
                className="whitespace-nowrap text-muted-foreground"
                closeOnClick={false}
                onClick={() => setUnfolded(true)}
              >
                {`Show ${folded} ${folded === 1 ? "option" : "options"} with no matches`}
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuList>
          <DropdownMenuEmpty>{field.emptyMessage}</DropdownMenuEmpty>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    </DropdownMenuFilter>
  );
}

/**
 * The one Filter picker (LR9): `trigger` opens a menu of the fields, with its own search. A hover,
 * a press or the right arrow on a field opens its values in a second menu, each with its count, and
 * Escape or the left arrow there goes back to the fields. Escape in the fields closes the picker
 * and gives the focus back to `trigger`, or to `returnFocusTo`'s element. The open state is the
 * caller's.
 */
function FilterMenu({
  fields,
  open,
  onOpenChange,
  trigger,
  returnFocusTo,
}: {
  fields: readonly FilterMenuField[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button that opens the picker. */
  trigger: ReactElement;
  /** Where Escape puts the focus back; none gives it back to `trigger`. */
  returnFocusTo?: () => HTMLElement | null;
}): ReactNode {
  return (
    <DropdownMenuFilter>
      <DropdownMenu onOpenChange={onOpenChange} open={open}>
        <DropdownMenuTrigger render={trigger} />
        <DropdownMenuContent
          align="start"
          className="w-56"
          finalFocus={returnFocusTo && (() => returnFocusTo() ?? true)}
        >
          <DropdownMenuInput aria-label="Search fields" placeholder="Filter…" />
          <DropdownMenuList>
            {fields.map((field) => (
              <FieldValues field={field} key={field.id} />
            ))}
          </DropdownMenuList>
          <DropdownMenuEmpty>No matching field.</DropdownMenuEmpty>
        </DropdownMenuContent>
      </DropdownMenu>
    </DropdownMenuFilter>
  );
}

export { FilterMenu, type FilterMenuField, type FilterMenuValue };
