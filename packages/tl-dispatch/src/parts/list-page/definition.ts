import type { ListRowProps } from "@legion/ui/blocks/list-row";
import type { ComponentType, ReactElement } from "react";

import type { Read, ShownFault } from "@/data/read";
import type { RoutePath } from "@/navigation/page-route";
import type { BandGroup } from "@/parts/list";

/** As the address writes it: a view, a group or an order the list does not know is kept, so the
 *  page can name it. */
export interface ListAddress<FilterKey extends string = string> {
  readonly view: string;
  readonly filters: Readonly<Record<FilterKey, readonly string[]>>;
  /** None takes the view's grouping, and the first order. */
  readonly group: string | undefined;
  readonly order: string | undefined;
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

export interface ViewDefaults<FilterKey extends string, Grouping extends string> {
  label: string;
  filters: Partial<Record<FilterKey, readonly string[]>>;
  group: Grouping;
}

export interface RowScope<Context, Grouping extends string = string> {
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

type ListKey = "view" | "group" | "order";

export interface ListDefinition<
  Row,
  Context,
  Search extends string,
  View extends string,
  Grouping extends string,
> {
  route: RoutePath<string, Search> & ([ListKey] extends [Search] ? unknown : never);
  useSource: (address: ListAddress<Exclude<Search, ListKey>>) => ListSource<Row, Context>;
  rowKey: (row: Row) => string;
  rowLink: (row: Row) => ReactElement;
  /** The first is the view of an address that names none, or one the list does not know. */
  views: Record<View, ViewDefaults<Exclude<Search, ListKey>, NoInfer<Grouping>>>;
  /** The view a bare address opens. */
  home: NoInfer<View>;
  /** In the picker's order. */
  filters: Record<Exclude<Search, ListKey>, ListFilter<Row, Context>>;
  groupings: Record<Grouping, ListGrouping<Row, Context>>;
  /** The first is the default. */
  orders: Record<string, ListOrder<Row>>;
  row: (row: Row, scope: RowScope<Context, NoInfer<Grouping>>) => RowParts;
  words: ListWords;
}

// Methods, not properties: a method's parameter takes a definition's narrower keys, where a
// property's would refuse them.
export type WideDefinition<Row, Context> = Omit<
  ListDefinition<Row, Context, string, string, string>,
  "useSource" | "row"
> & {
  useSource(address: ListAddress): ListSource<Row, Context>;
  row(row: Row, scope: RowScope<Context>): RowParts;
};

export type List<Row, Context> = WideDefinition<Row, Context> & {
  RowView: ComponentType<{ row: Row; scope: RowScope<Context> }>;
};
