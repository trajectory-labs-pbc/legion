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

type PickerFieldExtras = Partial<Pick<FilterMenuField, "emptyMessage" | "error" | "onOpen">>;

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
  end?: ReactNode;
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
