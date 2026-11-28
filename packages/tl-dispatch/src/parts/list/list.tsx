import { ListView, type ListViewGroup } from "@legion/ui/blocks/list-view";
import { type FocusEvent, type ReactNode, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";

/** A group of a `List`: its `more` is its Show more, there while rows wait behind it. */
export type ListGroup = ListViewGroup;

interface ListActions {
  /** The group in hand, which holds the focus, while rows wait behind its Show more. */
  more: string | undefined;
  onShowMore: (key: string) => void;
}

const useListActions = defineActions(appCatalog, "inbox", ({ more, onShowMore }: ListActions) => ({
  "show-more": {
    enabled: more !== undefined,
    run: () => {
      if (more !== undefined) onShowMore(more);
    },
  },
}));

/** The group of the list item that holds `element`. */
const groupOf = (element: EventTarget | null) =>
  element instanceof HTMLElement
    ? element.closest<HTMLElement>("[data-list-group]")?.dataset.listGroup
    : undefined;

/**
 * A page's list over `list-view`, with the list's commands: `Shift+→` draws more rows of the
 * group in hand, the one that holds the focus. The command is off while no such group waits on
 * Show more, so the key stays the browser's.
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
  const [inHand, setInHand] = useState<string | undefined>(undefined);
  const leave = (event: FocusEvent<HTMLUListElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setInHand(undefined);
  };
  const more = groups.find((group) => group.key === inHand && group.more !== undefined)?.key;
  useRegisterCommands(appCatalog, "inbox", useListActions({ more, onShowMore }));
  return (
    <ListView
      aria-label={label}
      groups={groups}
      onBlur={leave}
      onFocus={(event) => setInHand(groupOf(event.target))}
    />
  );
}
