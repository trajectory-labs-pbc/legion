import { keepsRow } from "@legion/ui/lib/filters";
import { useCallback, useMemo, useState } from "react";

import type { ShownFault } from "@/data/read";
import { usePageNavigate, usePageSearchAll } from "@/navigation/hooks";
import type { PageSearchInput } from "@/navigation/page-route";
import {
  type BandGroup,
  type Folds,
  type HeldRead,
  type ListBands,
  useHeldRead,
  useListBands,
} from "@/parts/list";
import { useDocumentTitle } from "@/upstream/shell";
import {
  addressSearch,
  entryOf,
  readAddress,
  shownGrouping,
  shownOrder,
  shownView,
  unknownValues,
  viewAddress,
  viewFiltersShown,
} from "./address";
import type { List, ListAddress, RowScope } from "./definition";
import { pickerFilters } from "./filters";
import { groupsOf } from "./groups";
import { type ListBar, useListBar } from "./use-list-bar";

export interface ListPage<Row, Context> {
  list: List<Row, Context>;
  /** On a bare address, the home view's search, which the page moves to. */
  redirect: PageSearchInput<string> | undefined;
  title: string;
  bar: ListBar;
  unknown: readonly string[];
  viewSearch: PageSearchInput<string>;
  read: HeldRead<unknown>;
  refreshFault: ShownFault | undefined;
  /** None before the first answer and for a failure; while a read is out, what was last drawn. */
  shown: { rows: readonly Row[]; scope: RowScope<Context> } | undefined;
  bands: ListBands<Row>;
  /** Filters beyond the view's own are on, so an empty list offers Clear filters. */
  filtered: boolean;
}

const NO_ROWS: readonly never[] = [];
const NO_GROUPS: readonly BandGroup<never>[] = [];

// `drawn` is undefined for what is not kept, a failure or an empty list, so a later load shows
// its skeleton.
function useLastDrawn<T>(loading: boolean, drawn: T | undefined): T | undefined {
  const [last, setLast] = useState<T | undefined>(undefined);
  const next = loading ? last : drawn;
  if (next !== last) setLast(next);
  return next;
}

function useFolds(): Folds {
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = useCallback(
    (key: string) =>
      setFolded((current) => {
        const next = new Set(current);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
    []
  );
  return [folded, toggle];
}

export function useListPage<Row, Context>(list: List<Row, Context>): ListPage<Row, Context> {
  useDocumentTitle(`${list.words.title} · Dispatch`);
  const all = usePageSearchAll(list.route);
  const written = useMemo(() => readAddress(list, all), [list, all]);
  const address = useMemo(() => written ?? viewAddress(list, list.home), [written, list]);
  const navigate = usePageNavigate();
  const write = useCallback(
    (next: ListAddress) => navigate(list.route, { search: addressSearch(next), replace: true }),
    [navigate, list]
  );
  const { read, context, refreshFault } = list.useSource(address);
  const ready = read.state === "ready" ? read.data : undefined;
  const candidates = ready?.rows ?? NO_ROWS;
  const now = ready?.now;
  const filters = useMemo(() => pickerFilters(list, context), [list, context]);
  const rows = useMemo(
    () => candidates.filter((row) => keepsRow(filters, row, address)),
    [candidates, filters, address]
  );
  const view = shownView(list, address);
  const grouping = shownGrouping(list, address);
  const order = shownOrder(list, address);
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
  const loading = read.state === "loading";
  // While a read the new address needs is out, the list keeps the rows it drew: it shows no
  // failure and no empty state for an answer it does not have yet.
  const kept = useLastDrawn(loading, live !== undefined && live.rows.length > 0 ? live : undefined);
  const shown = loading ? kept : live;
  return {
    list,
    redirect: written === undefined ? addressSearch(address) : undefined,
    title: entryOf(list.views, view, "view").label,
    bar: useListBar({ list, address, filters, rows: candidates, write }),
    unknown: unknownValues(list, address, context),
    viewSearch: addressSearch(viewAddress(list, view)),
    read: useHeldRead<unknown>(
      loading && kept !== undefined ? { state: "ready", data: kept, refreshError: undefined } : read
    ),
    refreshFault,
    shown,
    bands: useListBands(shown?.groups ?? NO_GROUPS, { folds: useFolds() }),
    filtered: !viewFiltersShown(list, address),
  };
}
