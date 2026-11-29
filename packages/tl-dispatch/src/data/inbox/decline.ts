import { useQueryClient } from "@tanstack/react-query";

import { api, apiErrorMessage, replaceQueryData } from "@/upstream/api";
import { type Ask, type AskRead, DISPATCH_EVENT_BODY_MAX } from "@/upstream/contract";
import {
  type AskPress,
  invalidateOwnerReads,
  useOutstandingAnswerWrite,
} from "@/upstream/logic/inbox";
import { dispatchWritingBox } from "@/upstream/logic/refs";
import { SendStoppedError, stoppedWriteNote, useSubmitGuard } from "@/upstream/writes";

export type { Ask } from "@/upstream/contract";

/** The longest note a decline carries, in the UTF-16 units the server counts. */
export const DECLINE_NOTE_MAX = DISPATCH_EVENT_BODY_MAX;

/** Upstream's line on the note's references: how each door opens, and that a pick tells nobody. */
export const DECLINE_NOTE_HINT = dispatchWritingBox("ask-decline-note", "ask-decline").hint;

interface DeclinePress extends AskPress {
  readonly input: { note?: string };
}

/** An ask's decline as a form draws it: the write, whether it is out, and why it failed. */
export interface AskDecline {
  /** Declines with `note`, trimmed; an empty note sends none. */
  decline: (note: string) => void;
  declining: boolean;
  /** Why the last decline failed, in the reader's words. */
  failure: string | undefined;
  /** Forgets a failed decline, as closing its dialog does. */
  reset: () => void;
}

/**
 * Upstream's decline of an open question, unchanged: one guarded write that holds the ask out of
 * the Inbox until the server decides, swaps the thread's ask for the decline, and refreshes the
 * reads of what the ask hangs from. `onDeclined` runs once the server records it.
 */
export function useAskDecline(ask: Ask, onDeclined?: (id: string) => void): AskDecline {
  const queryClient = useQueryClient();
  const guard = useSubmitGuard();
  const write = useOutstandingAnswerWrite({
    label: () => `Decline of “${ask.question}”`,
    method: "POST",
    write: (press: DeclinePress, bounds) => api.declineAsk(press.ask.id, press.input, bounds),
    onSettled: () => guard.release(),
    onSuccess: (declined, press) => {
      if (declined !== null) {
        replaceQueryData<AskRead>(queryClient, ["ask-thread", press.ask.id], (current) =>
          current === undefined ? undefined : { ...current, ask: declined }
        );
      }
      void queryClient.invalidateQueries({ queryKey: ["ask-thread", press.ask.id] });
      invalidateOwnerReads(queryClient, press.ask);
      onDeclined?.(press.ask.id);
    },
  });
  const error = write.isError ? write.error : null;
  return {
    decline: (note) => {
      const trimmed = note.trim();
      guard.guard(() => write.mutate({ ask, input: trimmed === "" ? {} : { note: trimmed } }));
    },
    declining: write.isPending,
    failure:
      error === null
        ? undefined
        : error instanceof SendStoppedError
          ? stoppedWriteNote("your decline", "made", {
              anew: "Pressing Decline to answer again sends a new decline.",
            })
          : apiErrorMessage(error, "Could not decline this question. Try again."),
    reset: () => write.reset(),
  };
}
