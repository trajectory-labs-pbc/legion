import type { PageSearchInput } from "@/navigation/page-route";
import type { ListAddress, ListSearchKey } from "./definition";
import { firstKey, isKey, keysOf } from "./keys";

type Values = readonly string[];

export interface ViewFilters<View extends string, Filter extends string> {
  views: Record<View, { filters: Partial<Record<Filter, Values>> }>;
  filters: Record<Filter, unknown>;
}

// The map's type cannot say that it holds every key of the list.
export function chosenOf<Filter extends string>(
  address: Pick<ListAddress<Filter>, "filters">,
  filter: Filter
): Values {
  const chosen = address.filters.get(filter);
  if (chosen === undefined) throw new Error(`the address has no filter "${filter}"`);
  return chosen;
}

export function viewAddress<View extends string, Filter extends string>(
  list: ViewFilters<View, Filter>,
  view: View
): ListAddress<Filter> {
  const own = list.views[view].filters;
  // A view names only the filters it sets.
  const filters = new Map(keysOf(list.filters).map((key) => [key, own[key] ?? []] as const));
  return { view, filters, group: undefined, order: undefined };
}

/** None for a bare address, which opens the home view. */
export function readAddress<Filter extends string>(
  list: { views: Record<string, unknown>; filters: Record<Filter, unknown> },
  all: (key: ListSearchKey | Filter) => Values
): ListAddress<Filter> | undefined {
  const filters = keysOf(list.filters);
  const keys: readonly (ListSearchKey | Filter)[] = ["view", "group", "order", ...filters];
  if (keys.every((key) => all(key).length === 0)) return undefined;
  const [view] = all("view");
  return {
    view: view ?? firstKey(list.views, "view"),
    filters: new Map(filters.map((key) => [key, all(key)] as const)),
    group: all("group")[0],
    order: all("order")[0],
  };
}

export const addressSearch = <Filter extends string>(
  address: ListAddress<Filter>
): PageSearchInput<ListSearchKey | Filter> => ({
  view: address.view,
  ...Object.fromEntries(address.filters),
  group: address.group,
  order: address.order,
});

/** What the list draws for an address: the first view for one it does not know, the view's
 *  grouping and the first order for none or an unknown one. */
export function resolve<View extends string, Grouping extends string, Order extends string>(
  list: {
    views: Record<View, { group: Grouping }>;
    groupings: Record<Grouping, unknown>;
    orders: Record<Order, unknown>;
  },
  { view: written, group, order }: Pick<ListAddress<never>, "view" | "group" | "order">
): { view: View; grouping: Grouping; order: Order } {
  const view = isKey(list.views, written) ? written : firstKey(list.views, "view");
  return {
    view,
    grouping: group !== undefined && isKey(list.groupings, group) ? group : list.views[view].group,
    order:
      order !== undefined && isKey(list.orders, order) ? order : firstKey(list.orders, "order"),
  };
}

const sameValues = (a: Values, b: Values) =>
  a.length === b.length && a.every((value) => b.includes(value));

export function viewFiltersShown<View extends string, Filter extends string>(
  list: ViewFilters<View, Filter>,
  view: View,
  address: ListAddress<Filter>
): boolean {
  const own = viewAddress(list, view);
  return keysOf(list.filters).every((key) =>
    sameValues(chosenOf(address, key), chosenOf(own, key))
  );
}

export const withViewFilters = <View extends string, Filter extends string>(
  list: ViewFilters<View, Filter>,
  view: View,
  address: ListAddress<Filter>
): ListAddress<Filter> => ({ ...address, filters: viewAddress(list, view).filters });

export function unknownValues<Context, Filter extends string>(
  list: {
    views: Record<string, unknown>;
    filters: Record<Filter, { known: (value: string, context: Context) => boolean }>;
    groupings: Record<string, unknown>;
    orders: Record<string, unknown>;
  },
  address: ListAddress<Filter>,
  context: Context
): Values {
  const named = (field: string, values: Values) => values.map((value) => `${field} "${value}"`);
  const { view, group, order } = address;
  return [
    ...named("view", isKey(list.views, view) ? [] : [view]),
    ...keysOf(list.filters).flatMap((key) =>
      named(
        key,
        chosenOf(address, key).filter((value) => !list.filters[key].known(value, context))
      )
    ),
    ...named("group", group === undefined || isKey(list.groupings, group) ? [] : [group]),
    ...named("order", order === undefined || isKey(list.orders, order) ? [] : [order]),
  ];
}
