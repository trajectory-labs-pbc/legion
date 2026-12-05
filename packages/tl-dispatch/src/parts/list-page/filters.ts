import { type PickerFilter, pickerFilter } from "@legion/ui/lib/filters";

import type { List, ListAddress } from "./definition";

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

export function pickerFilters<Row, Context>(
  list: List<Row, Context>,
  context: Context
): PickerFilter<ListAddress, Row>[] {
  return Object.entries(list.filters).map(([key, filter]) => {
    const valuesOf = (row: Row) => filter.valuesOf(row, context);
    return pickerFilter<ListAddress, Row>({
      key,
      label: filter.label,
      chosen: (address) => address.filters[key],
      withChosen: (address, chosen) => ({
        ...address,
        filters: { ...address.filters, [key]: chosen },
      }),
      keeps: (row, address) => {
        const chosen = address.filters[key];
        return chosen.length === 0 || valuesOf(row).some((value) => chosen.includes(value));
      },
      counts: (rows, counted) => countValues(rows, counted, valuesOf),
      vocabulary: (rows) => filter.vocabulary(rows, context),
      valueLabel: (value) => filter.valueLabel(value, context),
    });
  });
}
