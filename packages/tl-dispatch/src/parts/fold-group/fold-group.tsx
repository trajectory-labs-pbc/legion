import { GroupHeader } from "@legion/ui/blocks/group-header";
import type { ListViewGroup } from "@legion/ui/blocks/list-view";
import { type ComponentProps, type ReactNode, useEffect, useRef } from "react";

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
 * Opens the folded group that holds the row the address names, once for each row, so a link to
 * a row a fold hides shows it (LR7). The reader may fold the group again while the row stays
 * named; it then stays folded. `group` is the row's group, unknown until the list is read.
 */
export function useUnfoldNamedRow(
  row: string | undefined,
  group: string | undefined,
  folded: boolean,
  unfold: (group: string) => void
): void {
  const shown = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (row === undefined || group === undefined || shown.current === row) return;
    shown.current = row;
    if (folded) unfold(group);
  }, [row, group, folded, unfold]);
}

/**
 * A list's groups, each under its header, which folds it (LR7). The folds are kept in this
 * browser for `list`, the page and its grouping (LR7); a group starts open, and the group of the
 * row the address names (`named`, such as the peeked row) opens. `idOf` names a row.
 */
export function useFoldGroups<Row>(
  list: string,
  groups: readonly FoldGroupOf<Row>[],
  idOf: (row: Row) => string,
  named?: string
): FoldGroups<Row> {
  const folded = useListFolds((state) => state.folded[list]);
  const toggleFold = useListFolds((state) => state.toggleFold);
  const isOpen = (key: string) => folded?.[key] !== true;
  const namedGroup =
    named === undefined
      ? undefined
      : groups.find((group) => group.rows.some((row) => idOf(row) === named))?.key;
  const namedFolded = namedGroup !== undefined && !isOpen(namedGroup);
  useUnfoldNamedRow(named, namedGroup, namedFolded, (key) => toggleFold(list, key));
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
