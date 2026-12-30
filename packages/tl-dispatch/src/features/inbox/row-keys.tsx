import type { RefObject } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import {
  CopyKeyIcon,
  CopyReferenceIcon,
  DismissIcon,
  ErrorIcon,
  UnsnoozeIcon,
} from "@/commands/icons";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  markedRow,
  paneReplyBox,
  paneScroller,
  paneSnooze,
  rowKeysReach,
  rowReferences,
  scrollPane,
} from "@/data/inbox/references";
import { type ListedRow, listedRow } from "@/data/inbox/row";
import { type RowWriteEnd, type RowWrites, useRowWrites } from "@/data/inbox/row-writes";
import { type InboxListRow, type ReadingPaneSelection, rowId } from "@/data/inbox/selection";
import { copyWithToast, type ToastRequest, usePageToasts } from "@/parts/toasts";

/** The row the row keys act on, and whether it is the list's focused row. */
interface RowInHand {
  row: ListedRow;
  focused: boolean;
}

interface RowKeys {
  inHand: () => RowInHand | undefined;
  /** Opens a row: in the list's place below 1024 px. */
  open: ReadingPaneSelection["open"];
  writes: RowWrites;
  /** The Snooze of the pane's head while the pane shows beside the list, else null. */
  headSnooze: () => HTMLElement | null;
  /** The reply box of the thread the pane shows. */
  replyBox: () => HTMLElement | null;
  /** The pane's scroller, while the focus is in the list or on nothing. */
  scrollerFromList: () => HTMLElement | null;
}

/** What Space presses by itself. */
const TAKES_SPACE = "button, a[href], summary, input, [aria-haspopup]";

const DONE = {
  dismiss: { title: "Dismissed", icon: <DismissIcon /> },
  unsnooze: { title: "Un-snoozed", icon: <UnsnoozeIcon /> },
} as const;

/** The toast of a row write's end (R14): Undo after a success, Retry after a refusal, and Try
 *  again after an end that Dispatch may have made. */
export function rowWriteToast(end: RowWriteEnd): ToastRequest {
  switch (end.kind) {
    case "done":
      return { ...DONE[end.write], action: { label: "Undo", run: end.undo } };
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
  ({ inHand, open, writes, headSnooze, replyBox, scrollerFromList }: RowKeys) => {
    const references = () => {
      const hand = inHand();
      return hand === undefined ? undefined : rowReferences(hand.row);
    };
    const scroll = (to: Parameters<typeof scrollPane>[1], from = () => true) => ({
      when: () => from() && scrollerFromList() !== null,
      run: () => {
        const scroller = scrollerFromList();
        if (scroller !== null) scrollPane(scroller, to);
      },
    });
    const offSpace = () => document.activeElement?.matches(TAKES_SPACE) !== true;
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
      dismiss: write("dismiss"),
      "mark-read": write("markRead"),
      unsnooze: write("unsnooze"),
      // Upstream's `h` with no row marked, beside the list only: the pane's head holds the row's
      // Snooze, and the list's rows draw none.
      snooze: {
        when: () => rowKeysReach() && headSnooze() !== null,
        run: () => headSnooze()?.focus(),
      },
      // As upstream's `r`: on a focused thread with no pane beside the list, it opens the thread at
      // its reply box.
      reply: {
        when: () => {
          const hand = inHand();
          return hand?.row.kind === "thread" && (hand.focused || replyBox() !== null);
        },
        run: () => {
          const hand = inHand();
          if (hand?.focused === true) open(rowId(hand.row), { kind: "reply" });
          else replyBox()?.focus();
        },
      },
      "scroll-pane-down": scroll("down", offSpace),
      "scroll-pane-up": scroll("up", offSpace),
      "scroll-pane-to-start": scroll("start"),
      "scroll-pane-to-end": scroll("end"),
    };
  }
);

/**
 * The Inbox's row keys. `y` and `$mod+Shift+,` copy the row's reference, and `Shift+Y` and
 * `$mod+.` its issue key, each with the copy toast. `e` and Backspace dismiss a thread, `u` marks
 * it read and `Shift+H` brings a snoozed ask back, each with its toast (R14), and `h` moves the
 * focus to the Snooze of the pane's head while the pane shows beside the list. `r` moves it to a
 * thread's reply box, and Space, `g g` and `Shift+G` scroll the pane from the list. As upstream's do,
 * they act on the row the pane shows beside the list, which `j` and `k` move; with no pane beside
 * it, on the list's focused row, else on the row read in the list's place. An element of its own,
 * so a write's state draws only it again, not the page.
 */
export function InboxRowKeys({
  listRef,
  paneRef,
  rows,
  subject,
  beside,
  open,
  onWriteLive,
}: {
  listRef: RefObject<HTMLElement | null>;
  paneRef: RefObject<HTMLElement | null>;
  rows: readonly InboxListRow[];
  subject: InboxListRow | undefined;
  beside: boolean;
  open: ReadingPaneSelection["open"];
  /** Hears a row's dismiss go out and end, so its leaving is the reader's own move. */
  onWriteLive: (id: string, live: boolean) => void;
}): null {
  const raise = usePageToasts();
  const writes = useRowWrites({
    onEnd: (end) => raise(rowWriteToast(end)),
    onLive: onWriteLive,
  });
  const inHand = (): RowInHand | undefined => {
    const active = document.activeElement;
    const row =
      !beside && listRef.current?.contains(active) === true ? markedRow(rows, active) : undefined;
    if (row !== undefined) return { row: listedRow(row), focused: true };
    return subject === undefined ? undefined : { row: listedRow(subject), focused: false };
  };
  const headSnooze = () => (beside ? paneSnooze(paneRef.current) : null);
  const replyBox = () => paneReplyBox(paneRef.current);
  const scrollerFromList = () => {
    const active = document.activeElement;
    return active === document.body || listRef.current?.contains(active) === true
      ? paneScroller(paneRef.current)
      : null;
  };
  useRegisterCommands(
    appCatalog,
    "inbox-row",
    useRowActions({ inHand, open, writes, headSnooze, replyBox, scrollerFromList })
  );
  return null;
}
