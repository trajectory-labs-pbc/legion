import { ListView, type ListViewGroup } from "@legion/ui/blocks/list-view";
import { type ReactNode, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";

/** A group of a `List`: its items, and whether rows wait behind its Show more. */
export interface ListGroup extends ListViewGroup {
  /** Rows wait behind the group's Show more. */
  more: boolean;
}

interface ListActions {
  /** The group the focus is in, or none. */
  inHand: () => string | undefined;
  groups: readonly ListGroup[];
  onShowMore: (key: string) => void;
}

const useListActions = defineActions(appCatalog, "inbox", (actions: ListActions) => ({
  "show-more": {
    enabled: actions.groups.some((group) => group.more),
    run: () => {
      const key = actions.inHand();
      if (key !== undefined) actions.onShowMore(key);
    },
  },
}));

/**
 * A page's list over `list-view`, with the list's commands: `Shift+→` draws more rows of the
 * group in hand, the one the focus is in.
 */
export function List({
  label,
  groups,
  onShowMore,
}: {
  label: string;
  groups: readonly ListGroup[];
  onShowMore: (key: string) => void;
}): ReactNode {
  const ref = useRef<HTMLUListElement>(null);
  const inHand = () => {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || ref.current?.contains(focused) !== true) return;
    return focused.closest<HTMLElement>("[data-list-group]")?.dataset.listGroup;
  };
  useRegisterCommands(appCatalog, "inbox", useListActions({ inHand, groups, onShowMore }));
  return <ListView aria-label={label} groups={groups} ref={ref} />;
}
