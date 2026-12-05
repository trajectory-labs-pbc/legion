import { keepsRow } from "@legion/ui/lib/filters";
import { useMemo } from "react";

import type { ShownFault } from "@/data/read";
import type { PageSearchInput } from "@/navigation/page-route";
import { type BandGroup, type HeldRead, type ListBands, useListBands } from "@/parts/list";
import { useDocumentTitle } from "@/upstream/shell";
import { addressSearch, unknownValues, viewAddress, viewFiltersShown } from "./address";
import type { List, ListKeys, ListSearchKey, ListSource, RowScope } from "./definition";
import { pickerFilters } from "./filters";
import { groupsOf } from "./groups";
import { useFolds } from "./use-folds";
import { useKeptRows } from "./use-kept-rows";
import { type ListBar, useListBar } from "./use-list-bar";
import type { ListRoute } from "./use-list-route";

export interface ListPage<Row, Context, Keys extends ListKeys> {
  list: List<Row, Context, Keys>;
  redirect: ListRoute<Keys>["redirect"];
  title: string;
  bar: ListBar;
  unknown: readonly string[];
  viewSearch: PageSearchInput<ListSearchKey | Keys["filter"]>;
  read: HeldRead<unknown>;
  refreshFault: ShownFault | undefined;
  /** None before the first answer and for a failure; while a read is out, what was last drawn. */
  shown: { rows: readonly Row[]; scope: RowScope<Context, Keys["grouping"]> } | undefined;
  bands: ListBands<Row>;
  /** Filters beyond the view's own are on, so an empty list offers Clear filters. */
  filtered: boolean;
}

const NO_ROWS: readonly never[] = [];
const NO_GROUPS: readonly BandGroup<never>[] = [];

export function useListPage<Row, Context, Keys extends ListKeys>(
  list: List<Row, Context, Keys>,
  route: ListRoute<Keys>,
  { read, context, refreshFault }: ListSource<Row, Context>
): ListPage<Row, Context, Keys> {
  useDocumentTitle(`${list.words.title} · Dispatch`);
  const { address } = route;
  const { view, grouping, order } = route.resolved;
  const ready = read.state === "ready" ? read.data : undefined;
  const candidates = ready?.rows ?? NO_ROWS;
  const now = ready?.now;
  const filters = useMemo(() => pickerFilters(list, context), [list, context]);
  const rows = useMemo(
    () => candidates.filter((row) => keepsRow(filters, row, address)),
    [candidates, filters, address]
  );
  const groups = useMemo(
    () => groupsOf(list, rows, { grouping, order, context }),
    [list, rows, grouping, order, context]
  );
  // Its own memo: a row skips its draw while its scope is the same object.
  const scope = useMemo(
    () => (now === undefined ? undefined : { context, grouping, now }),
    [context, grouping, now]
  );
  const live = useMemo(
    () => (scope === undefined ? undefined : { rows, groups, scope }),
    [scope, rows, groups]
  );
  const kept = useKeptRows(read, live);
  const filtered = !viewFiltersShown(list, view, address);
  return {
    list,
    redirect: route.redirect,
    title: list.views[view].label,
    bar: useListBar({ list, route, filters, rows: candidates, filtered }),
    unknown: unknownValues(list, address, context),
    viewSearch: addressSearch(viewAddress(list, view)),
    read: kept.read,
    refreshFault,
    shown: kept.shown,
    bands: useListBands(kept.shown?.groups ?? NO_GROUPS, { folds: useFolds() }),
    filtered,
  };
}
