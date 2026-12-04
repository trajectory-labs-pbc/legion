import { useRef } from "react";

import type { MyReplyRow } from "@/upstream/contract";
import {
  type InboxDismissInput,
  type InboxListRow,
  rowId,
  SNOOZE_PRESETS,
  useInboxSelection,
} from "@/upstream/logic/inbox";
import { SendStoppedError, stoppedWriteNote } from "@/upstream/writes";
import { MARK_READ_METHOD, type RowWriteEnd, useMarkReadWrite } from "./row-writes";

/** The bulk Snooze picker's choices: upstream's presets, in upstream's order (INB-100). */
export const BULK_SNOOZE_CHOICES: readonly { id: string; label: string }[] = SNOOZE_PRESETS.map(
  ({ id, label }) => ({ id, label })
);

/** One bulk Mark read: the threads still out, the ones that failed, the first refusal's reason,
 *  and the first write the reader stopped. */
interface ReadPress {
  left: number;
  failed: MyReplyRow[];
  of: number;
  refusal: string | undefined;
  stopped: SendStoppedError | undefined;
}

/** The selection of the Inbox's list and the bar's actions on it (R6). */
export interface InboxBulk {
  isMarked: (id: string) => boolean;
  /** Whether a drawn row is selected, so each row shows its selection box (LR6), and the row
   *  keys act on the selected rows (R6). */
  selecting: boolean;
  /** Whether the bar shows: a mark on a drawn row, a bulk snooze out, or its refusal standing
   *  (INB-99, INB-106). */
  barShown: boolean;
  /** The selected rows the view draws, or every row the narrowing matches after Select all. */
  count: number;
  /** What the bar says beside the count: the bulk snooze's refusal, or that one is out. */
  message: string | undefined;
  /** How many selected rows each action applies to. */
  asks: number;
  threads: number;
  unread: number;
  /** Marks or unmarks a row; `on` marks it only, as an extend does. */
  toggle: (id: string, on?: boolean) => void;
  selectAll: () => void;
  /** Whether Select all has rows to select, and has not selected them already. */
  canSelectAll: boolean;
  clear: () => void;
  /** Whether a bulk snooze is out; the picker's presets are then off (INB-100). */
  snoozing: boolean;
  /** Snoozes the selected asks until the choice's moment, by its id in `BULK_SNOOZE_CHOICES`. */
  snooze: (choice: string) => void;
  dismiss: () => void;
  markRead: () => void;
  /** The line above the list: the last bulk dismiss's refusal, until the next press (R14). */
  dismissRefusal: string | undefined;
}

/**
 * The Inbox's selection, over upstream's `useInboxSelection` unchanged: its marks, Select all and
 * its Snooze and Dismiss, which act on the rows the view draws, or on every row the narrowing
 * matches after Select all. Mark read sends the read write of `u` for each selected unread thread,
 * and `onEnd` hears one end for the whole press: a refusal, else a write the reader stopped, whose
 * Retry or Try again sends only the threads that failed. As the row writes do, `onLive` hears each
 * dismissed row go out and end, and `onSnoozeLive` each snoozed ask, so the selection reads the
 * move as the reader's own.
 */
export function useInboxBulk({
  rows,
  candidates,
  drawnIds,
  onEnd,
  onLive,
  onSnoozeLive,
}: {
  /** The rows the narrowing matches, in the list's order. */
  rows: readonly InboxListRow[];
  /** Every row the reads answered, against which a mark whose row left drops out (INB-98). */
  candidates: readonly InboxListRow[];
  /** The rows the view draws, by id: not a folded group's, nor those behind Show more. */
  drawnIds: ReadonlySet<string>;
  onEnd: (end: RowWriteEnd) => void;
  onLive: (id: string, live: boolean) => void;
  onSnoozeLive: (askId: string, live: boolean) => void;
}): InboxBulk {
  const byId = new Map(rows.map((row) => [rowId(row), row]));
  const ended = (input: InboxDismissInput) => {
    if ("rows" in input) for (const named of input.rows) onLive(named.id, false);
  };
  const selection = useInboxSelection({
    // The Dismissed view, the one list that names its narrowing, is not drawn yet.
    asOf: undefined,
    candidates,
    drawnIds,
    filters: {},
    rows: byId,
    showDismissed: false,
    onSucceeded: ended,
    onFailed: ended,
  });
  const selected = selection.allRows
    ? rows
    : [...selection.marked].flatMap((id) => {
        const row = drawnIds.has(id) ? byId.get(id) : undefined;
        return row === undefined ? [] : [row];
      });
  const unread = selected.flatMap((row) =>
    row.kind === "thread" && row.thread.unread ? [row.thread] : []
  );

  // Each write's press, by the copy of its thread it sent, so a thread in two presses at once
  // settles both.
  const presses = useRef(new Map<MyReplyRow, ReadPress>());
  const settle = (pressed: MyReplyRow, error?: Error) => {
    const press = presses.current.get(pressed);
    if (press === undefined) return;
    presses.current.delete(pressed);
    press.left -= 1;
    if (error instanceof SendStoppedError) press.stopped ??= error;
    else if (error !== undefined) press.refusal ??= error.message;
    if (error !== undefined) press.failed.push(pressed);
    if (press.left > 0 || press.failed.length === 0) return;
    const { failed, of, refusal, stopped } = press;
    // Marking read again is harmless, so each goes again as a new write.
    const again = () => sendRead(failed);
    const threads = `${failed.length} of ${of} ${of === 1 ? "thread" : "threads"}`;
    if (refusal === undefined && stopped !== undefined) {
      onEnd({
        kind: "unconfirmed",
        note: stoppedWriteNote(`the read marks of ${threads}`, "saved", {
          method: MARK_READ_METHOD,
          stopped,
        }),
        tryAgain: again,
      });
      return;
    }
    onEnd({ kind: "refused", line: `Couldn't mark ${threads} read`, rest: refusal, retry: again });
  };
  const readWrite = useMarkReadWrite({
    onSucceeded: (pressed) => settle(pressed),
    onFailed: (pressed, error) => settle(pressed, error),
  });
  const sendRead = (threads: readonly MyReplyRow[]) => {
    const press: ReadPress = {
      left: threads.length,
      failed: [],
      of: threads.length,
      refusal: undefined,
      stopped: undefined,
    };
    for (const thread of threads) {
      const sent = { ...thread };
      presses.current.set(sent, press);
      readWrite.mutate(sent);
    }
  };

  const snoozing = selection.snoozing !== 0;
  return {
    isMarked: (id) => selection.marked.has(id),
    selecting: selected.length > 0,
    barShown: selection.barShown,
    count: selected.length,
    message: selection.snoozeRefusal ?? (snoozing ? `Snoozing ${selection.snoozing}…` : undefined),
    asks: selection.selectedAsks.length,
    threads: selection.selectedThreads.length,
    unread: unread.length,
    toggle: (id, on) => {
      if (on === undefined || on !== selection.marked.has(id)) selection.onMark(id);
    },
    selectAll: selection.selectAll,
    canSelectAll: !selection.allRows && rows.length > 0,
    clear: selection.clearSelection,
    snoozing,
    snooze: (choice) => {
      const until = SNOOZE_PRESETS.find((preset) => preset.id === choice)?.until(new Date());
      if (until === undefined) return;
      const asks = selection.selectedAsks;
      for (const id of asks) onSnoozeLive(id, true);
      void selection.snoozePick(until).finally(() => {
        for (const id of asks) onSnoozeLive(id, false);
      });
    },
    dismiss: () => {
      for (const { id } of selection.selectedThreads) onLive(id, true);
      selection.dismissPick();
    },
    markRead: () => sendRead(unread),
    dismissRefusal: selection.dismissWrite.refusal,
  };
}
