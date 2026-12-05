import { type ReactElement, type ReactNode, useState } from "react";
import { Count } from "#registry/legion/components/count";
import { Text } from "#registry/legion/components/text";
import type { FilterValue } from "#registry/legion/lib/filters";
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

interface FilterMenuField {
  id: string;
  label: string;
  values: readonly FilterValue[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  emptyMessage: string;
  error?: string;
  onOpen?: () => void;
}

function FieldValues({ field }: { field: FilterMenuField }) {
  const [query, setQuery] = useState("");
  const [unfolded, setUnfolded] = useState(false);
  const empty = (value: FilterValue) => value.count === 0 && !field.selected.includes(value.value);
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
  trigger: ReactElement;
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

export { FilterMenu, type FilterMenuField };
