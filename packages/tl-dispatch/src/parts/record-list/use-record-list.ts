import { useEffect, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";

interface RecordList {
  /** The rows' ids, in the order the list draws them. */
  ids: readonly string[];
  /** The row the peek shows, or none while it is closed. */
  peeked: string | undefined;
  /** Opens a row's page (LR4). */
  onOpen: (id: string) => void;
  /** Opens the peek on a row, or closes it with `undefined` (IV3). */
  onPeek: (id: string | undefined) => void;
}

interface ListState extends RecordList {
  highlighted: string | undefined;
  setHighlighted: (id: string) => void;
}

/** The row `step` places from the highlighted one, held at the list's ends. */
function stepped(ids: readonly string[], from: string | undefined, step: 1 | -1) {
  const at = from === undefined ? -1 : ids.indexOf(from);
  const next = at === -1 ? (step === 1 ? 0 : ids.length - 1) : at + step;
  return ids[Math.min(Math.max(next, 0), ids.length - 1)];
}

const useRecordListActions = defineActions(appCatalog, "record-list", (list: ListState) => {
  const move = (step: 1 | -1) => () => {
    const id = stepped(list.ids, list.highlighted, step);
    if (id === undefined) return;
    list.setHighlighted(id);
    // An open peek follows the highlight.
    if (list.peeked !== undefined) list.onPeek(id);
  };
  const { highlighted } = list;
  return {
    next: { enabled: list.ids.length > 0, run: move(1) },
    previous: { enabled: list.ids.length > 0, run: move(-1) },
    open: {
      enabled: highlighted !== undefined,
      run: () => {
        if (highlighted !== undefined) list.onOpen(highlighted);
      },
    },
    peek: {
      enabled: highlighted !== undefined,
      run: () => list.onPeek(highlighted),
    },
    "close-peek": {
      enabled: list.peeked !== undefined,
      run: () => {
        // The highlight stays on the row the peek showed.
        if (list.peeked !== undefined) list.setHighlighted(list.peeked);
        list.onPeek(undefined);
      },
    },
  };
});

/**
 * One highlight for the pointer and the keys (LR3), which `j` and `k` move, Enter opens and the
 * peek follows. No row is highlighted when the list opens, unless the peek names one.
 */
export function useRecordList(list: RecordList): {
  highlighted: string | undefined;
  highlight: (id: string) => void;
} {
  const [own, setHighlighted] = useState<string | undefined>(undefined);
  const highlighted = list.peeked ?? own;
  useRegisterCommands(
    appCatalog,
    "record-list",
    useRecordListActions({ ...list, highlighted, setHighlighted })
  );
  useEffect(() => {
    if (highlighted === undefined) return;
    window.document
      .querySelector(`[data-record-id="${window.CSS.escape(highlighted)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlighted]);
  return { highlighted, highlight: setHighlighted };
}
