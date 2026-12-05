import type { ListRowProps } from "@legion/ui/blocks/list-row";
import type { ComponentType, ReactElement } from "react";

import type { Read, ShownFault } from "@/data/read";
import type { RoutePath } from "@/navigation/page-route";
import type { BandGroup } from "@/parts/list";

export interface ListKeys {
  filter: string;
  view: string;
  grouping: string;
  order: string;
}

export type ListSearchKey = "view" | "group" | "order";

/** As the address writes it: a view, a group or an order the list does not know is kept, so the
 *  page can name it. */
export interface ListAddress<Filter extends string> {
  readonly view: string;
  readonly filters: ReadonlyMap<Filter, readonly string[]>;
  /** None takes the view's grouping, and the first order. */
  readonly group: string | undefined;
  readonly order: string | undefined;
}

/** What the list draws for an address, each a key of the list. */
export interface Resolved<Keys extends ListKeys> {
  view: Keys["view"];
  grouping: Keys["grouping"];
  order: Keys["order"];
}

export interface ListSource<Row, Context> {
  read: Read<{ rows: readonly Row[]; now: number }>;
  /** The same object until one of its facts changes: the filters, the groups and each row are
   *  memoized on it. */
  context: Context;
  refreshFault: ShownFault | undefined;
}

export interface ListFilter<Row, Context> {
  label: string;
  /** A row matches when it holds one of the values the address names. */
  valuesOf: (row: Row, context: Context) => readonly string[];
  vocabulary: (rows: readonly Row[], context: Context) => readonly string[];
  valueLabel: (value: string, context: Context) => string;
  /** A value it refuses is named in the page's notice. */
  known: (value: string, context: Context) => boolean;
}

export interface ListGrouping<Row, Context> {
  label: string;
  groups: (rows: readonly Row[], context: Context) => readonly BandGroup<Row>[];
}

export interface ListOrder<Row> {
  label: string;
  compare: (a: Row, b: Row) => number;
}

export interface ViewDefaults<Filter extends string, Grouping extends string> {
  label: string;
  filters: Partial<Record<Filter, readonly string[]>>;
  group: Grouping;
}

export interface RowScope<Context, Grouping extends string> {
  context: Context;
  grouping: Grouping;
  now: number;
}

export type RowParts = Pick<ListRowProps, "title" | "end">;

export interface ListWords {
  title: string;
  /** As a failure names the list: "the issues". */
  noun: string;
  loading: string;
  failed: string;
  empty: { title: string; description: (view: string) => string };
  noMatch: { title: string; description: string };
}

/** `NoInfer` marks where a key is used, not declared: the keys come from the route, `views`,
 *  `groupings` and `orders` alone, so a wrong use fails where it is written. */
export interface ListDefinition<Row, Context, Keys extends ListKeys> {
  route: RoutePath<string, ListSearchKey | Keys["filter"]>;
  rowKey: (row: Row) => string;
  rowLink: (row: Row) => ReactElement;
  /** The first is the view of an address that names none, or one the list does not know. */
  views: Record<Keys["view"], ViewDefaults<NoInfer<Keys["filter"]>, NoInfer<Keys["grouping"]>>>;
  /** The view a bare address opens. */
  home: NoInfer<Keys["view"]>;
  /** In the picker's order. */
  filters: Record<NoInfer<Keys["filter"]>, ListFilter<Row, Context>>;
  groupings: Record<Keys["grouping"], ListGrouping<Row, Context>>;
  /** The first is the default. */
  orders: Record<Keys["order"], ListOrder<Row>>;
  row: (row: Row, scope: RowScope<Context, NoInfer<Keys["grouping"]>>) => RowParts;
  words: ListWords;
}

export interface List<Row, Context, Keys extends ListKeys>
  extends ListDefinition<Row, Context, Keys> {
  RowView: ComponentType<{ row: Row; scope: RowScope<Context, Keys["grouping"]> }>;
}
