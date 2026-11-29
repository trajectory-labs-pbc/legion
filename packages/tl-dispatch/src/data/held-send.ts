import { apiErrorMessage } from "@/upstream/api";
import { type HeldSend, KEYED_SEND_LATE_TEXT } from "@/upstream/logic/agents";
import { SendStoppedError } from "@/upstream/writes";

/** What a message not yet made says of itself, and what the person can do to it. */
export interface HeldSendLine {
  readonly text: string;
  /** Dispatch refused it, or the person stopped it: drawn as a failure. */
  readonly failed: boolean;
  readonly retry: boolean;
  readonly discard: boolean;
  /** Stop trying for a late send; `stopping` once pressed, while its last attempt is out. */
  readonly stop: "stop" | "stopping" | undefined;
}

/**
 * Where a person's message to a session stands, as upstream's pending turn says it
 * (`PendingSendTurn`): refused with why, Retry and Discard; held by a sign-out in another tab,
 * with Discard while it waits; waiting behind an earlier message, with Discard; sending; or still
 * being tried past its deadline, with Stop trying.
 */
export function heldSendLine(held: HeldSend): HeldSendLine {
  const none = { failed: false, retry: false, discard: false, stop: undefined } as const;
  if (held.status === "refused") {
    return {
      ...none,
      text:
        held.refusal instanceof SendStoppedError
          ? held.refusal.message
          : `Could not send: ${apiErrorMessage(held.refusal, "could not reach the session")}`,
      failed: true,
      retry: true,
      discard: true,
    };
  }
  if (held.signingOutElsewhere) {
    return {
      ...none,
      text: "Waiting for a sign-out in another tab",
      discard: held.status === "waiting",
    };
  }
  if (held.status === "waiting") return { ...none, text: "Waiting to send", discard: true };
  if (held.status === "late") {
    return { ...none, text: KEYED_SEND_LATE_TEXT, stop: held.stopping ? "stopping" : "stop" };
  }
  return { ...none, text: "Sending…" };
}
