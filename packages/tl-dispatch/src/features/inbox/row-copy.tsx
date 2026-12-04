import type { RefObject } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { CopyKeyIcon, CopyReferenceIcon } from "@/commands/icons";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { markedRow, rowReferences } from "@/data/inbox/references";
import type { InboxListRow } from "@/data/inbox/selection";
import { copyWithToast } from "@/parts/toasts";

/** The row the copy keys act on, and whether it is the list's focused row. */
interface RowInHand {
  row: InboxListRow;
  focused: boolean;
}

interface RowCopy {
  inHand: () => RowInHand | undefined;
  /** Opens a row: in the list's place below 1024 px. */
  open: (id: string) => void;
}

const useRowCopyActions = defineActions(appCatalog, "inbox-row", ({ inHand, open }: RowCopy) => {
  const references = () => {
    const hand = inHand();
    return hand === undefined ? undefined : rowReferences(hand.row);
  };
  return {
    // Off on an Agent row, which has no reference, so `y` stays the browser's there.
    "copy-ref": {
      when: () => references()?.reference !== undefined,
      run: () => {
        const hand = inHand();
        const text = hand === undefined ? undefined : rowReferences(hand.row).reference;
        if (hand === undefined || text === undefined) return;
        void copyWithToast({ text, title: "Copied reference", icon: <CopyReferenceIcon /> });
        // As upstream's `y` does in a list with no pane beside it, a focused ask opens too.
        if (hand.focused && hand.row.kind === "ask") open(hand.row.ask.id);
      },
    },
    "copy-key": {
      when: () => references()?.issueKey !== undefined,
      run: () => {
        const key = references()?.issueKey;
        if (key !== undefined) {
          void copyWithToast({ text: key, title: `Copied ${key}`, icon: <CopyKeyIcon /> });
        }
      },
    },
  };
});

/**
 * The Inbox's copy keys: `y` and `$mod+Shift+,` copy the row's reference, and `Shift+Y` and
 * `$mod+.` its issue key, each with the copy toast. As upstream's do, they act on the row the pane
 * shows beside the list, which `j` and `k` move; with no pane beside it, on the list's focused
 * row, else on the row read in the list's place.
 */
export function useRowCopy({
  listRef,
  rows,
  subject,
  beside,
  open,
}: {
  listRef: RefObject<HTMLElement | null>;
  rows: readonly InboxListRow[];
  subject: InboxListRow | undefined;
  beside: boolean;
  open: (id: string) => void;
}): void {
  const inHand = (): RowInHand | undefined => {
    const active = document.activeElement;
    const row =
      !beside && listRef.current?.contains(active) === true ? markedRow(rows, active) : undefined;
    if (row !== undefined) return { row, focused: true };
    return subject === undefined ? undefined : { row: subject, focused: false };
  };
  useRegisterCommands(appCatalog, "inbox-row", useRowCopyActions({ inHand, open }));
}
