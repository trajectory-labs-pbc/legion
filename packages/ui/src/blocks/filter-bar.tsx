import type { ReactNode } from "react";

import { FilterChip, FilterChips } from "#registry/legion/blocks/filter-chips";
import type { FilterMenuField } from "#registry/legion/blocks/filter-menu";
import {
  activeFilters,
  type Filter,
  type PickerFilter,
  pickerValues,
  withoutFilters,
} from "#registry/legion/lib/filters";

/** What a view adds to one field of the picker: its message while no value matches, an error,
 *  and what opening it starts, such as a read of its values. */
type PickerFieldExtras = Partial<Pick<FilterMenuField, "emptyMessage" | "error" | "onOpen">>;

/**
 * The Filter picker's fields and the chips' row of a view's filters, which write the address the
 * view gives, and Clear filters, none while no filter is on. `picker` are the filters the picker
 * sets, in its order; `chipOnly` are those another control sets, such as a link, whose chips
 * come first. The view keeps its own catalog commands, which open the picker and clear.
 */
export function filterBar<A, R, K extends string>({
  picker,
  chipOnly = [],
  address,
  rows,
  write,
  end,
  extras = {},
}: {
  picker: readonly PickerFilter<A, R, K>[];
  chipOnly?: readonly Filter<A>[];
  address: A;
  /** The rows the values count: those every filter but the picker's and the search keeps,
   *  so a `chipOnly` filter narrows them before. */
  rows: readonly R[];
  write: (address: A) => void;
  /** At the right of the chips' row, such as Clear filters. */
  end?: ReactNode;
  /** By the filter's key, which must be a picker filter's. */
  extras?: Partial<Record<NoInfer<K>, PickerFieldExtras>>;
}): { fields: FilterMenuField[]; chips: ReactNode; clear: (() => void) | undefined } {
  const filters = [...chipOnly, ...picker];
  const active = activeFilters(filters, address);
  return {
    fields: picker.map((filter) => ({
      id: filter.key,
      label: filter.label,
      values: pickerValues(picker, filter, address, rows),
      selected: filter.chosen(address),
      onChange: (next) => write(filter.withChosen(address, next)),
      emptyMessage: `No matching ${filter.label.toLowerCase()}.`,
      ...extras[filter.key],
    })),
    // Nothing while no filter is on (R10).
    chips:
      active.length === 0 ? null : (
        <FilterChips end={end}>
          {active.map((chip) => (
            <FilterChip
              field={chip.label}
              key={chip.key}
              onRemove={() => write(chip.without)}
              values={chip.values}
            />
          ))}
        </FilterChips>
      ),
    clear: active.length === 0 ? undefined : () => write(withoutFilters(filters, address)),
  };
}
