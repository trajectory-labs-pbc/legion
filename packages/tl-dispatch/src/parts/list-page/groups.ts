import type { ReactNode } from "react";

import type { BandGroup } from "@/parts/list";
import type { ListGrouping, ListOrder } from "./definition";

export const byName = (keys: readonly string[]) => [...keys].sort((a, b) => a.localeCompare(b));

export function groupedBy<Row, Context>({
  label,
  keyOf,
  keys,
  head,
}: {
  label: string;
  keyOf: (row: Row, context: Context) => string;
  /** The groups' keys in their order; one that holds no row makes no group. */
  keys: (held: readonly string[], context: Context) => readonly string[];
  head: (
    key: string,
    rows: readonly Row[],
    context: Context
  ) => { label: string; glyph?: ReactNode };
}): ListGrouping<Row, Context> {
  return {
    label,
    groups: (rows, context) => {
      const buckets = new Map<string, Row[]>();
      for (const row of rows) {
        const key = keyOf(row, context);
        const bucket = buckets.get(key);
        if (bucket === undefined) buckets.set(key, [row]);
        else bucket.push(row);
      }
      return keys([...buckets.keys()], context).flatMap((key): BandGroup<Row>[] => {
        const held = buckets.get(key);
        return held === undefined ? [] : [{ key, ...head(key, held, context), rows: held }];
      });
    },
  };
}

export const flat = <Row>(): ListGrouping<Row, unknown> => ({
  label: "No grouping",
  groups: (rows) => (rows.length === 0 ? [] : [{ key: "all", label: undefined, rows }]),
});

export const orderedRows = <Row, Order extends string>(
  list: { orders: Record<Order, ListOrder<Row>> },
  rows: readonly Row[],
  order: Order
): readonly Row[] => [...rows].sort(list.orders[order].compare);

/** A group's key leads with its grouping, so a fold never meets a group of another grouping. */
export const groupsOf = <Row, Context, Grouping extends string, Order extends string>(
  list: {
    groupings: Record<Grouping, ListGrouping<Row, Context>>;
    orders: Record<Order, ListOrder<Row>>;
  },
  rows: readonly Row[],
  { grouping, order, context }: { grouping: Grouping; order: Order; context: Context }
): readonly BandGroup<Row>[] =>
  list.groupings[grouping]
    .groups(orderedRows(list, rows, order), context)
    .map((group) => ({ ...group, key: `${grouping}:${group.key}` }));
