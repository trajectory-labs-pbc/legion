import { type PickerFilter, pickerFilter } from "@legion/ui/lib/filters";

import { chosenOf } from "./address";
import type { ListAddress, ListFilter } from "./definition";
import { keysOf } from "./keys";

export const sortedValues = (values: Iterable<string>): string[] =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b));

function countValues<Row>(
  rows: readonly Row[],
  counted: (row: Row) => boolean,
  valuesOf: (row: Row) => readonly string[]
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!counted(row)) continue;
    for (const value of valuesOf(row)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

export type ListPicker<Row, Filter extends string> = PickerFilter<ListAddress<Filter>, Row, Filter>;

export function pickerFilters<Row, Context, Filter extends string>(
  list: { filters: Record<Filter, ListFilter<Row, Context>> },
  context: Context
): ListPicker<Row, Filter>[] {
  return keysOf(list.filters).map((key) => {
    const filter = list.filters[key];
    const valuesOf = (row: Row) => filter.valuesOf(row, context);
    return pickerFilter<ListAddress<Filter>, Row, Filter>({
      key,
      label: filter.label,
      chosen: (address) => chosenOf(address, key),
      withChosen: (address, chosen) => ({
        ...address,
        filters: new Map(address.filters).set(key, chosen),
      }),
      keeps: (row, address) => {
        const chosen = chosenOf(address, key);
        return chosen.length === 0 || valuesOf(row).some((value) => chosen.includes(value));
      },
      counts: (rows, counted) => countValues(rows, counted, valuesOf),
      vocabulary: (rows) => filter.vocabulary(rows, context),
      valueLabel: (value) => filter.valueLabel(value, context),
    });
  });
}
