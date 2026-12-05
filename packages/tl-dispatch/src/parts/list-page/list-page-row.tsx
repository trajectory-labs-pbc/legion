import { ListRow } from "@legion/ui/blocks/list-row";
import { type ComponentType, memo, type ReactNode } from "react";

import { useRowHighlight } from "@/parts/list";
import type { RowScope, WideDefinition } from "./definition";

// A component for each list, made once where the list is defined: `memo` of one generic
// component would lose the row's type.
export function listRowView<Row, Context>(
  list: Pick<WideDefinition<Row, Context>, "rowKey" | "rowLink" | "row">
): ComponentType<{ row: Row; scope: RowScope<Context> }> {
  return memo(function ListPageRow({
    row,
    scope,
  }: {
    row: Row;
    scope: RowScope<Context>;
  }): ReactNode {
    const highlight = useRowHighlight(list.rowKey(row));
    return <ListRow {...highlight} {...list.row(row, scope)} render={list.rowLink(row)} />;
  });
}
