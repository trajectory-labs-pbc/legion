import { GroupHeader } from "@legion/ui/blocks/group-header";
import type { ListViewGroup } from "@legion/ui/blocks/list-view";
import type { ComponentProps, ReactNode } from "react";

import { useListFolds } from "@/stores/list-folds";

type HeaderProps = Omit<ComponentProps<typeof GroupHeader>, "open" | "onOpenChange">;

/** One group of a folding list: its header's parts, and the rows and Show more it draws open. */
export interface FoldGroupOf<Row> extends HeaderProps {
  key: string;
  rows: readonly Row[];
  more?: ListViewGroup["more"];
}

/** A folding list: the rows its keys walk, and its groups for `ListView`. */
export interface FoldGroups<Row> {
  /** The rows of the open groups, in the order the list draws them: `j` and `k` walk these, so
   *  they never land on a row a fold hides (LR3, LR7). */
  walk: readonly Row[];
  /** The groups for `ListView`, each row drawn by `node`; a folded group draws no rows. */
  draw: (node: (row: Row) => ReactNode) => ListViewGroup[];
}

/**
 * A list's groups, each under its header, which folds it (LR7). The folds are kept in this
 * browser for `list`, the page and its grouping (LR7); a group starts open. `idOf` names a row.
 */
export function useFoldGroups<Row>(
  list: string,
  groups: readonly FoldGroupOf<Row>[],
  idOf: (row: Row) => string
): FoldGroups<Row> {
  const folded = useListFolds((state) => state.folded[list]);
  const toggleFold = useListFolds((state) => state.toggleFold);
  const isOpen = (key: string) => folded?.[key] !== true;
  return {
    walk: groups.flatMap((group) => (isOpen(group.key) ? group.rows : [])),
    draw: (node) =>
      groups.map(({ key, rows, more, ...header }) => {
        const open = isOpen(key);
        return {
          key,
          header: (
            <GroupHeader {...header} onOpenChange={() => toggleFold(list, key)} open={open} />
          ),
          rows: open ? rows.map((row) => ({ key: idOf(row), node: node(row) })) : [],
          more: open ? more : undefined,
        };
      }),
  };
}
