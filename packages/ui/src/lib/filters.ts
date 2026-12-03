// The filters of a view, with no read and no word of their own: a view declares its filters with
// them, and the filter-menu, filter-chips and filter-bar blocks draw them.

/** One value of a picker filter, with the rows it would keep. */
export interface FilterValue {
  value: string;
  label: string;
  count: number;
}

/**
 * A filter that a view's address `A` can hold, which shows as a chip under the view's header
 * (R10). A view declares its filters; the Filter picker, the chips and Clear filters read them.
 */
export interface Filter<A> {
  key: string;
  label: string;
  /** What the address holds, as the chip names it; none while the filter is off. */
  chipValues(address: A): readonly string[];
  /** The address with the filter off, as the chip's × leaves it. */
  cleared(address: A): A;
}

/** A filter that the Filter picker sets: the reader ticks values, and each counts the rows `R`
 *  it would keep. The view gives how a row matches and counts, from its own logic. `K` are the
 *  view's keys, so what a view adds to a field names a filter it has. */
export interface PickerFilter<A, R, K extends string = string> extends Filter<A> {
  key: K;
  chosen(address: A): readonly string[];
  withChosen(address: A, chosen: readonly string[]): A;
  /** Whether the filter keeps a row under the address. */
  keeps(row: R, address: A): boolean;
  /** How many rows hold each value, of the rows `counted` keeps. */
  counts(rows: readonly R[], counted: (row: R) => boolean): ReadonlyMap<string, number>;
  /** The values listed in their order, before each value the address holds that they lack. */
  vocabulary(rows: readonly R[]): readonly string[];
  valueLabel(value: string): string;
}

/** A picker filter whose chip names each value it holds, and whose × leaves it holding none,
 *  unless the filter gives its own. */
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

/** Whether every filter keeps the row. */
export const keepsRow = <A, R>(filters: readonly PickerFilter<A, R>[], row: R, address: A) =>
  filters.every((filter) => filter.keeps(row, address));

/**
 * A filter's values, each with the rows it would keep under every other filter, so a value the
 * narrowed list has rows for never reads 0 (INB-75). Then each value the address holds that
 * the vocabulary lacks, so the reader always sees what they filter by (INB-76).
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

/** One filter that is on, as a chip, with the address its × leaves. */
export interface ActiveFilter<A> {
  key: string;
  label: string;
  values: readonly string[];
  without: A;
}

/** The filters that are on, in their order. */
export function activeFilters<A>(filters: readonly Filter<A>[], address: A): ActiveFilter<A>[] {
  return filters.flatMap(({ key, label, chipValues, cleared }) => {
    const values = chipValues(address);
    return values.length === 0 ? [] : [{ key, label, values, without: cleared(address) }];
  });
}

/** The address with every filter off, as Clear filters leaves it. */
export const withoutFilters = <A>(filters: readonly Filter<A>[], address: A): A =>
  filters.reduce((next, filter) => filter.cleared(next), address);
