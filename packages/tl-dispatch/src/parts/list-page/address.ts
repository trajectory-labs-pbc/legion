import type { PageSearchInput } from "@/navigation/page-route";
import type { List, ListAddress } from "./definition";

const isKey = (record: object, key: string | undefined): key is string =>
  key !== undefined && Object.hasOwn(record, key);

export function entryOf<T>(record: Readonly<Record<string, T>>, key: string, what: string): T {
  if (!Object.hasOwn(record, key)) throw new Error(`the list has no ${what} "${key}"`);
  return record[key];
}

function firstKey(record: object, what: string): string {
  const [first] = Object.keys(record);
  if (first === undefined) throw new Error(`a list with no ${what}`);
  return first;
}

export function viewAddress<Row, Context>(list: List<Row, Context>, view: string): ListAddress {
  const own = entryOf(list.views, view, "view").filters;
  const filters: Record<string, readonly string[]> = {};
  for (const key of Object.keys(list.filters)) filters[key] = own[key] ?? [];
  return { view, filters, group: undefined, order: undefined };
}

/** None for a bare address, which opens the home view. */
export function readAddress<Row, Context>(
  list: List<Row, Context>,
  all: (key: string) => readonly string[]
): ListAddress | undefined {
  const keys = ["view", "group", "order", ...Object.keys(list.filters)];
  if (keys.every((key) => all(key).length === 0)) return undefined;
  const [view] = all("view");
  const filters: Record<string, readonly string[]> = {};
  for (const key of Object.keys(list.filters)) filters[key] = all(key);
  return {
    view: view ?? firstKey(list.views, "view"),
    filters,
    group: all("group")[0],
    order: all("order")[0],
  };
}

export const addressSearch = (address: ListAddress): PageSearchInput<string> => ({
  view: address.view,
  ...address.filters,
  group: address.group,
  order: address.order,
});

export const shownView = <Row, Context>(list: List<Row, Context>, address: ListAddress): string =>
  isKey(list.views, address.view) ? address.view : firstKey(list.views, "view");

export const shownGrouping = <Row, Context>(
  list: List<Row, Context>,
  address: ListAddress
): string =>
  isKey(list.groupings, address.group)
    ? address.group
    : entryOf(list.views, shownView(list, address), "view").group;

export const shownOrder = <Row, Context>(list: List<Row, Context>, address: ListAddress): string =>
  isKey(list.orders, address.order) ? address.order : firstKey(list.orders, "order");

const sameValues = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

export function viewFiltersShown<Row, Context>(
  list: List<Row, Context>,
  address: ListAddress
): boolean {
  const own = viewAddress(list, shownView(list, address)).filters;
  return Object.keys(list.filters).every((key) => sameValues(address.filters[key], own[key]));
}

export const withViewFilters = <Row, Context>(
  list: List<Row, Context>,
  address: ListAddress
): ListAddress => ({ ...address, filters: viewAddress(list, shownView(list, address)).filters });

export function unknownValues<Row, Context>(
  list: List<Row, Context>,
  address: ListAddress,
  context: Context
): readonly string[] {
  const named = (field: string, values: readonly string[]) =>
    values.map((value) => `${field} "${value}"`);
  const { view, group, order } = address;
  return [
    ...named("view", isKey(list.views, view) ? [] : [view]),
    ...Object.entries(list.filters).flatMap(([key, filter]) =>
      named(
        key,
        address.filters[key].filter((value) => !filter.known(value, context))
      )
    ),
    ...named("group", group === undefined || isKey(list.groupings, group) ? [] : [group]),
    ...named("order", order === undefined || isKey(list.orders, order) ? [] : [order]),
  ];
}
