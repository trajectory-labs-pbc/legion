import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { api } from "@/upstream/api";
import type { MyReplyRow, UserAgentState } from "@/upstream/contract";
import {
  AskSnoozeContext,
  dismissRow,
  type InboxDismissInput,
  inboxThreadRow,
  isSnoozed,
  storeAgentState,
  useInboxDismiss,
  useInboxWrites,
} from "@/upstream/logic/inbox";
import { myRepliesKey } from "@/upstream/queries";
import {
  refusedNote,
  retriesUnderItsKey,
  SendStoppedError,
  stoppedWriteNote,
  useKeyedWrite,
} from "@/upstream/writes";
import type { InboxListRow } from "./selection";

/** How one press of a row write ended, in the words its toast shows (R14). An Undo's own success
 *  shows nothing, and mark read's neither. */
export type RowWriteEnd =
  | { readonly kind: "done"; readonly write: "dismiss" | "unsnooze"; readonly undo: () => void }
  | {
      readonly kind: "refused";
      /** The first line of upstream's refusal note, and the rest of it. */
      readonly line: string;
      readonly rest: string | undefined;
      readonly retry: () => void;
    }
  | { readonly kind: "unconfirmed"; readonly note: string; readonly tryAgain: () => void };

/** A note's first line, cut at its first clause, and the rest: "Could not dismiss 1 thread" and
 *  Dispatch's reason. */
export function noteLines(note: string): { line: string; rest: string | undefined } {
  const cut = /: | — |\. /.exec(note);
  const line = cut === null ? note : note.slice(0, cut.index);
  const rest = cut === null ? undefined : note.slice(cut.index + cut[0].length).trim();
  return { line: line.replace(/\.$/, ""), rest: rest === "" ? undefined : rest };
}

/** How a press that failed ended: refused, or unconfirmed where it ended stopped and Dispatch may
 *  have made it. Try again makes that press again under its key while Dispatch holds the key
 *  (`held`), else it is a new press. */
function failedEnd(
  error: Error,
  {
    refused,
    unconfirmed,
    again,
    anew,
  }: {
    refused: string;
    unconfirmed: (stopped: SendStoppedError, held: boolean) => string;
    again: () => void;
    anew: () => void;
  }
): RowWriteEnd {
  if (!(error instanceof SendStoppedError)) {
    return { kind: "refused", ...noteLines(refused), retry: anew };
  }
  const held = retriesUnderItsKey(error);
  return { kind: "unconfirmed", note: unconfirmed(error, held), tryAgain: held ? again : anew };
}

/** Says a row's press is out (`true`) or ended (`false`), so the list reads the row's move as the
 *  reader's own. */
type Live = (on: boolean) => void;

const noLive: Live = () => undefined;

/** Makes the press `write` holds stopped, the one `wanted` names, again under its own key. */
function againUnderKey<V>(
  write: {
    stopped: (wanted: (variables: V) => boolean) => { readonly variables: V } | undefined;
    again: (press: { readonly variables: V }) => boolean;
  },
  variables: V,
  live: Live
): void {
  const press = write.stopped((held) => held === variables);
  if (press === undefined) return;
  live(true);
  if (!write.again(press)) live(false);
}

const MARK_READ_METHOD = "PUT";

/** One row write: whether it applies to a row, and its press. */
export interface RowWrite {
  can: (row: InboxListRow) => boolean;
  run: (row: InboxListRow) => void;
}

/** The row writes of the Inbox's keys, one press per row (R14): dismiss a thread, mark a thread
 *  read, and bring a snoozed ask back now. */
export interface RowWrites {
  dismiss: RowWrite;
  markRead: RowWrite;
  unsnooze: RowWrite;
}

/** A row key's un-snooze, or its Undo, until the Inbox's write of it ends. */
interface SnoozePress {
  readonly until: string | null;
  /** The moment an un-snoozed ask was snoozed to, which its Undo snoozes it to again. */
  readonly before: string | undefined;
  /** Whether the write was seen out, so a render before it goes out does not end it. */
  seenOut: boolean;
}

type RowsDismiss = Extract<InboxDismissInput, { rows: unknown }>;

/**
 * The Inbox's row writes: dismiss over upstream's hook, the un-snooze over the Inbox's own snooze
 * writes (`InboxAskWrites`), and mark read over upstream's request, which no upstream hook sends.
 * Each leaves the pending-writes indicator when it ends, and `onEnd` says how each press ended.
 * `onLive` hears a dismiss go out and end, so the selection reads the row's move as the reader's
 * own; the snooze writes say so themselves (`useReadingPaneSelection`).
 */
export function useRowWrites({
  onEnd,
  onLive,
}: {
  onEnd: (end: RowWriteEnd) => void;
  onLive: (id: string, live: boolean) => void;
}): RowWrites {
  const queryClient = useQueryClient();
  // Upstream's dismiss settles a press by its rows' ids, so each press is kept by its first row.
  const dismissing = useRef(new Map<string, RowsDismiss>());
  const refused = useRef<RowsDismiss | undefined>(undefined);
  const dismissWrite = useInboxDismiss({
    onSettled: (ids, wasRefused) => {
      for (const id of ids) onLive(id, false);
      const first = ids[0];
      const input = first === undefined ? undefined : dismissing.current.get(first);
      if (first === undefined || input === undefined) return;
      dismissing.current.delete(first);
      if (wasRefused) refused.current = input;
      else if (input.restore !== true) {
        const back = { restore: true, rows: input.rows };
        onEnd({ kind: "done", write: "dismiss", undo: () => sendDismiss(back) });
      }
    },
  });
  const sendDismiss = (input: RowsDismiss) => {
    const first = input.rows[0];
    if (first === undefined) return;
    dismissing.current.set(first.id, input);
    // A restore takes no row out, so only a dismiss's rows are the reader's own move.
    if (input.restore !== true) for (const row of input.rows) onLive(row.id, true);
    dismissWrite.submit(input);
  };
  // Upstream says a refused or stopped dismiss only in its `refusal`, set as the press settles.
  const { refusal } = dismissWrite;
  useEffect(() => {
    const input = refused.current;
    if (refusal === undefined || input === undefined) return;
    refused.current = undefined;
    onEnd({ kind: "refused", ...noteLines(refusal), retry: () => sendDismiss(input) });
  });
  // Upstream keeps a snoozed ask's moment only on the row, so the un-snooze keeps it for its Undo.
  const snoozes = useInboxWrites(AskSnoozeContext);
  const snoozing = useRef(new Map<string, SnoozePress>());
  const sendSnooze = (askId: string, until: string | null, before: string | undefined) => {
    snoozing.current.set(askId, { until, before, seenOut: false });
    snoozes.of(askId).submit(until);
  };
  useEffect(() => {
    for (const [askId, press] of snoozing.current) {
      if (snoozes.out.has(askId)) press.seenOut = true;
      if (snoozes.out.has(askId) || !press.seenOut) continue;
      snoozing.current.delete(askId);
      const write = snoozes.of(askId);
      if (write.failed) {
        const what = press.until === null ? "un-snooze" : "snooze";
        onEnd({
          kind: "refused",
          line: `Couldn't ${what} this ask`,
          rest: write.error,
          retry: () => {
            snoozing.current.set(askId, { ...press, seenOut: false });
            write.retry();
          },
        });
      } else if (press.until === null && press.before !== undefined) {
        const before = press.before;
        onEnd({
          kind: "done",
          write: "unsnooze",
          undo: () => sendSnooze(askId, before, undefined),
        });
      }
    }
  });
  // Upstream's mark read, local to `ThreadRowCard`: the press carries the row as it stood, and
  // an Agent row is read by its session's mark, any other row by its thread's (copies.json).
  const markReadWrite = useKeyedWrite<UserAgentState | undefined, MyReplyRow>({
    inline: true,
    label: () => "Thread marked read",
    method: MARK_READ_METHOD,
    write: async (pressed, bounds) => {
      const read = inboxThreadRow(pressed);
      if (read.kind === "agent") {
        return api.putAgentState(read.session.id, { read_replies: read.unread_reply_ids }, bounds);
      }
      await api.markThreadRead(pressed.thread_id, pressed.reply.created_at, bounds);
      return undefined;
    },
    onSuccess: (state, pressed) => {
      const read = inboxThreadRow(pressed);
      if (state !== null && state !== undefined && read.kind === "agent") {
        storeAgentState(queryClient, read.session.id, state);
      }
      return queryClient.invalidateQueries({ queryKey: myRepliesKey });
    },
    onError: (error, pressed) =>
      onEnd(
        failedEnd(error, {
          refused: refusedNote("mark this thread read", error),
          unconfirmed: (stopped) =>
            stoppedWriteNote("this thread's read mark", "saved", {
              method: MARK_READ_METHOD,
              stopped,
            }),
          again: () => againUnderKey(markReadWrite, pressed, noLive),
          anew: () => markReadWrite.mutate(pressed),
        })
      ),
  });
  return {
    dismiss: {
      can: (row) => dismissRow(row) !== undefined,
      run: (row) => {
        const named = dismissRow(row);
        if (named === undefined) return;
        sendDismiss({ rows: [named] });
      },
    },
    markRead: {
      // One press at a time on a row, as upstream's button is off while its write is out.
      can: (row) =>
        row.kind === "thread" &&
        row.thread.unread &&
        !(markReadWrite.isPending && markReadWrite.variables?.thread_id === row.thread.thread_id),
      run: (row) => {
        if (row.kind === "thread") markReadWrite.mutate(row.thread);
      },
    },
    unsnooze: {
      can: (row) => row.kind === "ask" && isSnoozed(row.ask),
      run: (row) => {
        if (row.kind !== "ask") return;
        sendSnooze(row.ask.id, null, row.ask.snoozed_until ?? undefined);
      },
    },
  };
}
