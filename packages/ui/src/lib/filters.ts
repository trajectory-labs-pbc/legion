export interface FilterValue {
  value: string;
  label: string;
  count: number;
}

export interface Filter<A> {
  key: string;
  label: string;
  chipValues(address: A): readonly string[];
  cleared(address: A): A;
}

export interface PickerFilter<A, R, K extends string = string> extends Filter<A> {
  key: K;
  chosen(address: A): readonly string[];
  withChosen(address: A, chosen: readonly string[]): A;
  keeps(row: R, address: A): boolean;
  counts(rows: readonly R[], counted: (row: R) => boolean): ReadonlyMap<string, number>;
  vocabulary(rows: readonly R[]): readonly string[];
  valueLabel(value: string): string;
}

export function pickerFilter<A, R, K extends string = string>(
  filter: Omit<PickerFilter<A, R, K>, "chipValues" | "cleared"> &
    Partial<Pick<PickerFilter<A, R, K>, "chipValues" | "cleared">>
): PickerFilter<A, R, K> {
  return {
    chipValues: (address) => filter.chosen(address).map((value) => filter.valueLabel(value)),
    cleared: (address) => filter.withChosen(address, []),
    ...filter,
  };
}

export const keepsRow = <A, R>(filters: readonly PickerFilter<A, R>[], row: R, address: A) =>
  filters.every((filter) => filter.keeps(row, address));

/**
 * A filter's values, each with the rows it would keep under every other filter, so a value the
 * narrowed list has rows for never reads 0. Then each value the address holds that the
 * vocabulary lacks, so the reader always sees what they filter by.
 */
export function pickerValues<A, R>(
  filters: readonly PickerFilter<A, R>[],
  filter: PickerFilter<A, R>,
  address: A,
  rows: readonly R[]
): FilterValue[] {
  const others = filters.filter((other) => other !== filter);
  const counts = filter.counts(rows, (row) => keepsRow(others, row, address));
  const listed = filter.vocabulary(rows);
  const chosen = filter.chosen(address);
  return [...listed, ...chosen.filter((value) => !listed.includes(value))].map((value) => ({
    value,
    label: filter.valueLabel(value),
    count: counts.get(value) ?? 0,
  }));
}

export interface ActiveFilter<A> {
  key: string;
  label: string;
  values: readonly string[];
  without: A;
}

export function activeFilters<A>(filters: readonly Filter<A>[], address: A): ActiveFilter<A>[] {
  return filters.flatMap(({ key, label, chipValues, cleared }) => {
    const values = chipValues(address);
    return values.length === 0 ? [] : [{ key, label, values, without: cleared(address) }];
  });
}

export const withoutFilters = <A>(filters: readonly Filter<A>[], address: A): A =>
  filters.reduce((next, filter) => filter.cleared(next), address);
