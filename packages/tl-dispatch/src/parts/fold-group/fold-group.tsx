import { GroupHeader } from "@legion/ui/blocks/group-header";
import type { ListViewGroup } from "@legion/ui/blocks/list-view";
import type { ComponentProps } from "react";

import { useListFolds } from "@/stores/list-folds";

type HeaderProps = Omit<ComponentProps<typeof GroupHeader>, "open" | "onOpenChange">;

/** One group of a folding list: its header's parts, and the rows and Show more it draws open. */
export interface FoldGroupOf extends HeaderProps {
  key: string;
  rows: ListViewGroup["rows"];
  more?: ListViewGroup["more"];
}

/**
 * A list's groups for `ListView`, each under its header, which folds it (LR7). The folds are kept
 * in this browser for `list`, the page and its grouping (LR14); a group starts open.
 */
export function useFoldGroups(list: string, groups: readonly FoldGroupOf[]): ListViewGroup[] {
  const folded = useListFolds((state) => state.folded[list]);
  const toggleFold = useListFolds((state) => state.toggleFold);
  return groups.map(({ key, rows, more, ...header }) => {
    const open = folded?.[key] !== true;
    return {
      key,
      header: <GroupHeader {...header} onOpenChange={() => toggleFold(list, key)} open={open} />,
      rows: open ? rows : [],
      more: open ? more : undefined,
    };
  });
}
