import type { RefObject } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import {
  CopyKeyIcon,
  CopyReferenceIcon,
  DismissIcon,
  ErrorIcon,
  SnoozeIcon,
  UnsnoozeIcon,
} from "@/commands/icons";
import { useRegisterCommands } from "@/commands/use-register-commands";
import type { InboxBulk } from "@/data/inbox/bulk";
import {
  markedButton,
  markedRow,
  paneSnooze,
  rowKeysReach,
  rowReferences,
} from "@/data/inbox/references";
import { type RowWriteEnd, type RowWrites, useRowWrites } from "@/data/inbox/row-writes";
import { type InboxListRow, rowId } from "@/data/inbox/selection";
import { copyWithToast, type ToastRequest, usePageToasts } from "@/parts/toasts";

/** The row the row keys act on, and whether it is the list's focused row. */
interface RowInHand {
  row: InboxListRow;
  focused: boolean;
}

interface RowKeys {
  inHand: () => RowInHand | undefined;
  /** Opens a row: in the list's place below 1024 px. */
  open: (id: string) => void;
  writes: RowWrites;
  /** The Snooze of the pane's head while the pane shows beside the list, else null. */
  headSnooze: () => HTMLElement | null;
  bulk: InboxBulk;
  /** Moves the focus to the bar's Snooze, which Escape leaves for the row in hand. */
  openPicker: () => void;
  /** Whether the focus is in the reading pane, where `$mod+a` is the browser's. */
  inPane: () => boolean;
  /** Whether the list shows: not while a row is read in its place, where the list's own keys
   *  do nothing (R2). */
  listShown: () => boolean;
  /** The row `delta` rows from the row in hand, in the order the list draws them. */
  rowBeside: (delta: 1 | -1) => string | undefined;
  /** Moves the row in hand to the row with this id, as `j` and `k` do. */
  moveTo: (id: string, delta: 1 | -1) => void;
}

const DONE = {
  dismiss: { title: "Dismissed", icon: <DismissIcon /> },
  snooze: { title: "Snoozed", icon: <SnoozeIcon /> },
  unsnooze: { title: "Un-snoozed", icon: <UnsnoozeIcon /> },
} as const;

/** The toast of a row write's or a bulk write's end (R14): Undo after a success, with the bulk
 *  write's count ("Dismissed 12"), Retry after a refusal, and Try again after an end that Dispatch
 *  may have made. */
export function rowWriteToast(end: RowWriteEnd): ToastRequest {
  switch (end.kind) {
    case "done": {
      const { title, icon } = DONE[end.write];
      return {
        title: end.count === undefined ? title : `${title} ${end.count}`,
        icon,
        action: { label: "Undo", run: end.undo },
      };
    }
    case "refused":
      return {
        title: end.line,
        tooltip: end.rest,
        failure: true,
        icon: <ErrorIcon />,
        action: { label: "Retry", run: end.retry },
      };
    case "unconfirmed":
      return {
        title: "It may have been made",
        tooltip: end.note,
        failure: true,
        icon: <ErrorIcon />,
        action: { label: "Try again", run: end.tryAgain },
      };
  }
}

const useRowActions = defineActions(
  appCatalog,
  "inbox-row",
  ({
    inHand,
    open,
    writes,
    headSnooze,
    bulk,
    openPicker,
    inPane,
    listShown,
    rowBeside,
    moveTo,
  }: RowKeys) => {
    const references = () => {
      const hand = inHand();
      return hand === undefined ? undefined : rowReferences(hand.row);
    };
    // A write's key stays the browser's where the write does not apply, and in an ask the reader
    // is answering.
    const write = (which: keyof RowWrites) => ({
      when: () => {
        const hand = inHand();
        return hand !== undefined && rowKeysReach() && writes[which].can(hand.row);
      },
      run: () => {
        const hand = inHand();
        if (hand !== undefined) writes[which].run(hand.row);
      },
    });
    // While drawn rows are selected, the bar's key acts on the selected rows it applies to, and
    // is off where none does (R6, R8).
    // Hidden marks are not acted on while a row is read in the list's place (R2).
    const selected = bulk.count > 0 && listShown();
    const bulkWrite = (applies: number, run: () => void, row: ReturnType<typeof write>) =>
      selected ? { enabled: applies > 0, when: rowKeysReach, run } : row;
    // Marks the row in hand and the next one, and moves to it.
    const extend = (delta: 1 | -1) => ({
      when: () =>
        rowKeysReach() && listShown() && inHand() !== undefined && rowBeside(delta) !== undefined,
      run: () => {
        const hand = inHand();
        const next = rowBeside(delta);
        if (hand === undefined || next === undefined) return;
        bulk.toggle(rowId(hand.row), true);
        bulk.toggle(next, true);
        moveTo(next, delta);
      },
    });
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
      dismiss: bulkWrite(bulk.threads, bulk.dismiss, write("dismiss")),
      "mark-read": bulkWrite(bulk.unread, bulk.markRead, write("markRead")),
      unsnooze: write("unsnooze"),
      // With asks selected, the bar's picker (INB-116); else upstream's `h` beside the list only:
      // the pane's head holds the row's Snooze, and the list's rows draw none.
      snooze: selected
        ? {
            enabled: bulk.asks > 0 || bulk.snoozing,
            when: rowKeysReach,
            run: openPicker,
          }
        : { when: () => rowKeysReach() && headSnooze() !== null, run: () => headSnooze()?.focus() },
      "toggle-mark": {
        when: () => rowKeysReach() && listShown() && inHand() !== undefined,
        run: () => {
          const hand = inHand();
          if (hand !== undefined) bulk.toggle(rowId(hand.row));
        },
      },
      "extend-down": extend(1),
      "extend-up": extend(-1),
      // Upstream's Select all hides once every row is selected. In the pane, the browser's.
      "select-all": {
        enabled: bulk.canSelectAll,
        when: () => rowKeysReach() && listShown() && !inPane(),
        run: bulk.selectAll,
      },
    };
  }
);

/**
 * The Inbox's row keys. `y` and `$mod+Shift+,` copy the row's reference, and `Shift+Y` and
 * `$mod+.` its issue key, each with the copy toast. `e` and Backspace dismiss a thread, `u` marks
 * it read and `Shift+H` brings a snoozed ask back, each with its toast (R14), and `h` moves the
 * focus to the Snooze of the pane's head while the pane shows beside the list. As upstream's do,
 * they act on the row the pane shows beside the list, which `j` and `k` move; with no pane beside
 * it, on the list's focused row, else on the row read in the list's place. `x` marks or unmarks
 * that row, `Shift+↓` and `Shift+↑` mark it and the next one, and `$mod+a` marks every row, none
 * of them while a row is read in the list's place (R2); while the list shows and
 * drawn rows are marked, `e`, `u` and `h` act on them, through the selection bar (R6). An element
 * of its own, so a write's state draws only it again, not the page.
 */
export function InboxRowKeys({
  listRef,
  paneRef,
  rows,
  subject,
  beside,
  open,
  step,
  onWriteLive,
  onSnoozeLive,
  bulk,
  drawnOrder,
  openPicker,
}: {
  listRef: RefObject<HTMLElement | null>;
  paneRef: RefObject<HTMLElement | null>;
  rows: readonly InboxListRow[];
  subject: InboxListRow | undefined;
  beside: boolean;
  open: (id: string) => void;
  /** Moves the pane's row one step, as `j` and `k` do beside the list. */
  step: (delta: 1 | -1) => void;
  /** Hears a row's dismiss go out and end, so its leaving is the reader's own move. */
  onWriteLive: (id: string, live: boolean) => void;
  /** Hears a row's un-snooze go out and end, as the pane head's Snooze tells the list. */
  onSnoozeLive: (askId: string, live: boolean) => void;
  bulk: InboxBulk;
  /** The ids of the rows the list draws, in its order. */
  drawnOrder: readonly string[];
  /** Moves the focus to the bar's Snooze, as `h` does while rows are selected. */
  openPicker: () => void;
}): null {
  const raise = usePageToasts();
  const writes = useRowWrites({
    onEnd: (end) => raise(rowWriteToast(end)),
    onLive: onWriteLive,
    onSnoozeLive,
  });
  const inHand = (): RowInHand | undefined => {
    const active = document.activeElement;
    const row =
      !beside && listRef.current?.contains(active) === true ? markedRow(rows, active) : undefined;
    if (row !== undefined) return { row, focused: true };
    return subject === undefined ? undefined : { row: subject, focused: false };
  };
  const headSnooze = () => (beside ? paneSnooze(paneRef.current) : null);
  const rowBeside = (delta: 1 | -1) => {
    const hand = inHand();
    const at = hand === undefined ? -1 : drawnOrder.indexOf(rowId(hand.row));
    return at === -1 ? undefined : drawnOrder[at + delta];
  };
  // Beside the pane the pane's row moves; else the focus, to the row's own button.
  const moveTo = (id: string, delta: 1 | -1) => {
    if (inHand()?.focused === false) step(delta);
    else markedButton(listRef.current, id)?.focus();
  };
  useRegisterCommands(
    appCatalog,
    "inbox-row",
    useRowActions({
      inHand,
      open,
      writes,
      headSnooze,
      bulk,
      openPicker,
      inPane: () => paneRef.current?.contains(document.activeElement) === true,
      listShown: () => beside || subject === undefined,
      rowBeside,
      moveTo,
    })
  );
  return null;
}
