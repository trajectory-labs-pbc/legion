import { ListRow } from "@legion/ui/blocks/list-row";
import { type ComponentType, memo, type ReactElement, type ReactNode } from "react";

import { useRowHighlight } from "@/parts/list";
import type { RowParts, RowScope } from "./definition";

// A component for each list, made once where the list is defined: `memo` of one generic
// component would lose the row's type.
export function listRowView<Row, Context, Grouping extends string>(list: {
  rowKey: (row: Row) => string;
  rowLink: (row: Row) => ReactElement;
  row: (row: Row, scope: RowScope<Context, Grouping>) => RowParts;
}): ComponentType<{ row: Row; scope: RowScope<Context, Grouping> }> {
  return memo(function ListPageRow({
    row,
    scope,
  }: {
    row: Row;
    scope: RowScope<Context, Grouping>;
  }): ReactNode {
    const highlight = useRowHighlight(list.rowKey(row));
    return <ListRow {...highlight} {...list.row(row, scope)} render={list.rowLink(row)} />;
  });
}
