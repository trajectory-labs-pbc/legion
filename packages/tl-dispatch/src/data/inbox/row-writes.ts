import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";

import { api } from "@/upstream/api";
import type { MyReplyRow, UserAgentState } from "@/upstream/contract";
import {
  type AskSnoozePress,
  type AskSnoozeWrite,
  dismissRefusalText,
  dismissRow,
  dismissStoppedText,
  type InboxDismiss,
  type InboxDismissInput,
  type InboxDismissRow,
  inboxThreadRow,
  isSnoozed,
  storeAgentState,
  useAskSnooze,
  useInboxDismiss,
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

/** The rows a dismiss took out: none for a restore or a press over the list's narrowing. */
export function dismissedRows(input: InboxDismissInput): readonly InboxDismissRow[] | undefined {
  return input.restore !== true && "rows" in input ? input.rows : undefined;
}

/** How one press of a row write or a bulk write ended, in the words its toast shows (R14). A bulk
 *  write's success counts the rows Dispatch took. An Undo's own success shows nothing, and mark
 *  read's neither. */
export type RowWriteEnd =
  | {
      readonly kind: "done";
      readonly write: "dismiss" | "snooze" | "unsnooze";
      readonly count?: number;
      readonly undo: () => void;
    }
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

/** A note's first sentence. */
const firstSentence = (note: string) => {
  const end = note.indexOf(". ");
  return end === -1 ? note : note.slice(0, end + 1);
};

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

/** One dismiss write's failure, a restore's included. Upstream's stopped note ends on a new write,
 *  so under a key Dispatch still holds it keeps its first sentence. */
export function dismissFailure(
  write: InboxDismiss,
  input: InboxDismissInput,
  error: Error,
  live: Live = noLive
): RowWriteEnd {
  const count = "rows" in input ? input.rows.length : 0;
  const restore = input.restore === true;
  return failedEnd(error, {
    refused: dismissRefusalText(count, restore, error.message),
    unconfirmed: (_stopped, held) => {
      const note = dismissStoppedText(count, restore);
      return held ? firstSentence(note) : note;
    },
    again: () => againUnderKey(write, input, live),
    anew: () => {
      live(true);
      write.submit(input);
    },
  });
}

/** One snooze write's failure, an un-snooze's or its Undo's. */
function snoozeFailure(
  write: AskSnoozeWrite,
  press: AskSnoozePress,
  error: Error,
  live: Live
): RowWriteEnd {
  const back = press.until === null;
  return failedEnd(error, {
    refused: refusedNote(back ? "un-snooze this ask" : "snooze this ask", error),
    unconfirmed: (stopped) =>
      stoppedWriteNote(back ? "the un-snooze" : "the snooze", "saved", {
        method: back ? "DELETE" : "PUT",
        stopped,
      }),
    again: () => againUnderKey(write, press, live),
    anew: () => {
      live(true);
      write.submit(press.until, press.askId);
    },
  });
}

export const MARK_READ_METHOD = "PUT";

/** Upstream's mark read, local to `ThreadRowCard`, as one keyed write per thread: the press
 *  carries the row as it stood, and an Agent row is read by its session's mark, any other row by
 *  its thread's (copies.json). `onFailed` hears each press that ended refused or stopped. */
export function useMarkReadWrite({
  onSucceeded,
  onFailed,
}: {
  onSucceeded?: (pressed: MyReplyRow) => void;
  onFailed: (pressed: MyReplyRow, error: Error) => void;
}) {
  const queryClient = useQueryClient();
  return useKeyedWrite<UserAgentState | undefined, MyReplyRow>({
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
      onSucceeded?.(pressed);
      return queryClient.invalidateQueries({ queryKey: myRepliesKey });
    },
    onError: (error, pressed) => onFailed(pressed, error),
  });
}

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

/**
 * The Inbox's row writes, each over upstream's hook, and mark read over upstream's request, which
 * no upstream hook sends. Each is `inline: true`, so it leaves the pending-writes indicator when it
 * ends, and `onEnd` says how each press ended. As upstream's pane head tells the list, `onLive`
 * hears a dismiss go out and end, and `onSnoozeLive` a snooze or un-snooze, so the selection reads
 * the row's move as the reader's own and keeps a snoozing row drawn.
 */
export function useRowWrites({
  onEnd,
  onLive,
  onSnoozeLive,
}: {
  onEnd: (end: RowWriteEnd) => void;
  onLive: (id: string, live: boolean) => void;
  onSnoozeLive: (askId: string, live: boolean) => void;
}): RowWrites {
  // A restore takes no row out, so only a dismiss's rows are the reader's own move.
  const dismissLive =
    (input: InboxDismissInput): Live =>
    (on) => {
      for (const named of dismissedRows(input) ?? []) onLive(named.id, on);
    };
  const snoozeLive =
    (askId: string): Live =>
    (on) =>
      onSnoozeLive(askId, on);
  // One write for a dismiss and its Undo, a restore, whose success shows nothing.
  const dismissWrite = useInboxDismiss({
    onSettled: (ids) => {
      for (const id of ids) onLive(id, false);
    },
    onSucceeded: (input) => {
      const rows = dismissedRows(input);
      if (rows === undefined) return;
      const back = { restore: true, rows: [...rows] };
      onEnd({ kind: "done", write: "dismiss", undo: () => sendDismiss(back) });
    },
    onFailed: (input, error) =>
      onEnd(dismissFailure(dismissWrite, input, error, dismissLive(input))),
  });
  const sendDismiss = (input: InboxDismissInput) => {
    dismissLive(input)(true);
    dismissWrite.submit(input);
  };
  // One write for an un-snooze and its Undo, a snooze, whose success shows nothing. Each press
  // names its ask, so the hook has none of its own. Upstream keeps a snoozed ask's moment only on
  // the row, so the un-snooze keeps it for its Undo until it lands.
  const snoozedUntil = useRef(new Map<string, string>());
  const snoozeWrite = useAskSnooze("", {
    onSucceeded: ({ askId, until }) => {
      onSnoozeLive(askId, false);
      if (until !== null) return;
      const before = snoozedUntil.current.get(askId);
      snoozedUntil.current.delete(askId);
      if (before === undefined) return;
      onEnd({ kind: "done", write: "unsnooze", undo: () => sendSnooze(askId, before) });
    },
    onFailed: (press, error) => {
      onSnoozeLive(press.askId, false);
      onEnd(snoozeFailure(snoozeWrite, press, error, snoozeLive(press.askId)));
    },
  });
  const sendSnooze = (askId: string, until: string | null) => {
    onSnoozeLive(askId, true);
    snoozeWrite.submit(until, askId);
  };
  const markReadWrite = useMarkReadWrite({
    onFailed: (pressed, error) =>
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
        const until = row.ask.snoozed_until;
        if (until !== null && until !== undefined) snoozedUntil.current.set(row.ask.id, until);
        sendSnooze(row.ask.id, null);
      },
    },
  };
}
