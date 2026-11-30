import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { api, apiErrorMessage } from "@/upstream/api";
import type {
  Agent,
  BroadcastExclusion,
  BroadcastRead,
  BroadcastRecipient,
  BroadcastSummary,
  DisplayTree,
  Message,
  MessageDeliveryMode,
} from "@/upstream/contract";
import {
  useAgents,
  useAgentText,
  useMarkShownRepliesRead,
  usePlainHeadline,
} from "@/upstream/data-hooks";
import {
  type AgentPart,
  capabilitiesForTarget,
  capabilityLabel,
  DELETED_POST_DELIVERY_ERROR,
  deliveryAttempts,
  deliveryMode,
  duplicateText,
  endedByDeleteText,
  excludedParts,
  failureGuidance,
  isSafeRetry,
  MODE_LABELS,
  queuedParts,
  strandedRetryGuidance,
  type TargetedMessageAttempt,
  textSourceOf,
  withGuidance,
} from "@/upstream/logic/broadcasts";

import { type Read, useRead } from "./read";
import { type RecordWrite, useWrite } from "./write";

/** How long the server leaves a delivery claim before another sender may take it, as upstream
 *  reads it (one minute): past it, a pending attempt is nobody's. */
const CLAIM_LEASE_MS = 60_000;

type Actor = BroadcastSummary["author"];

/** A Markdown body as the read view draws it. */
export interface Body {
  readonly markdown: string;
  readonly tree: DisplayTree | undefined;
}

/** A broadcast's title, on its page and in its peek: whom it went to. */
export const broadcastTitle = (recipients: number) =>
  `Broadcast to ${recipients} ${recipients === 1 ? "agent" : "agents"}`;

/** One sent broadcast as its row draws it. */
export interface BroadcastRowFacts {
  readonly id: string;
  /** "Broadcast to 3 agents". */
  readonly title: string;
  readonly author: Actor;
  /** The mode it went in, in upstream's words. */
  readonly mode: string;
  readonly at: Date;
  /** "2 of 3 answered". */
  readonly answered: string;
  /** How many of its recipients answered, of how many. */
  readonly replies: number;
  readonly recipients: number;
  readonly body: Body;
}

const answeredWords = (answered: number, recipients: number) =>
  `${answered} of ${recipients} answered`;

function rowFacts(sent: BroadcastSummary): BroadcastRowFacts {
  return {
    id: sent.id,
    title: broadcastTitle(sent.recipients),
    author: sent.author,
    mode: capabilityLabel(sent.delivery),
    at: new Date(sent.created_at),
    answered: answeredWords(sent.replies, sent.recipients),
    replies: sent.replies,
    recipients: sent.recipients,
    body: { markdown: sent.body, tree: sent.body_tree },
  };
}

/** Every broadcast Dispatch has sent, newest first, under upstream's key, which every message
 *  event refreshes. It reads the agent list too, so a session that sent one is named by its title. */
export function useBroadcasts(): Read<readonly BroadcastRowFacts[]> {
  useAgents(true, true);
  return useRead(
    { queryKey: ["broadcast", "list"], queryFn: () => api.listBroadcasts() },
    { select: (list: readonly BroadcastSummary[]) => list.map(rowFacts) }
  );
}

/** A broadcast's message as one plain line, its references read as names, for its row and its
 *  peek's title; its Markdown's first line until the reading answers. `reads` draws nothing. */
export function useBroadcastLine(body: Body): { line: string; reads: ReactNode } {
  const plain = usePlainHeadline(body.tree, body.markdown, { firstLine: true });
  const fallback = body.markdown.split("\n").find((line) => line.trim() !== "") ?? "";
  return { line: plain.text?.text ?? fallback.trim(), reads: plain.reads };
}

/** A broadcast's whole message as plain text, its references read as names, for a pointer reader
 *  of its one-line row, as upstream's `fullTitle` is. `reads` draws nothing. */
export function useBroadcastText(body: Body): { text: string | undefined; reads: ReactNode } {
  const plain = usePlainHeadline(body.tree, body.markdown);
  return { text: plain.text?.text, reads: plain.reads };
}

/** What became of one recipient's copy, in a word for its mark. */
export type CopyState =
  | "answered"
  | "conversation"
  | "failed"
  | "queued"
  | "sending"
  | "asking"
  | "sent"
  | "unsent";

/** A way to send a recipient's copy again: its mode and its button's words, and why the session
 *  cannot take it where it cannot. */
export interface RetryMode {
  readonly mode: MessageDeliveryMode;
  readonly label: string;
  readonly unsupported: string | undefined;
}

/** A reply in a recipient's thread. */
export interface ReplyFacts {
  readonly id: string;
  readonly author: Actor;
  readonly at: Date;
  readonly body: Body & { readonly source: ReturnType<typeof textSourceOf> };
}

/** One recipient of a broadcast, as its row draws it. */
export interface RecipientFacts {
  readonly sessionId: string;
  readonly messageId: string;
  readonly state: CopyState;
  /** Upstream's line on what became of the copy, with the guidance its retry adds. */
  readonly status: string;
  /** The earlier attempts, oldest first, each one line. */
  readonly earlier: readonly string[];
  /** When the newest attempt was made. */
  readonly at: Date | undefined;
  /** The sends again it is offered, none where it answered, landed or is still out. */
  readonly retry: readonly RetryMode[];
  /** Upstream's guidance under a Retry of a send nobody carries. */
  readonly strandedGuidance: string | undefined;
  readonly replies: readonly ReplyFacts[];
  /** The replies as upstream marks them read. */
  readonly shown: readonly Message[];
}

/** One broadcast as its page draws it. */
export interface BroadcastFacts {
  readonly id: string;
  readonly author: Actor;
  readonly mode: string;
  readonly at: Date;
  readonly answered: string;
  readonly body: Body;
  readonly recipients: readonly RecipientFacts[];
  /** A recipient session's name, as upstream names it in text. */
  readonly name: (sessionId: string) => string;
}

type Words = (part: AgentPart) => string;
const sentence = (parts: readonly AgentPart[], words: Words) => parts.map(words).join("");

function failedText(attempt: TargetedMessageAttempt): string {
  return attempt.error === DELETED_POST_DELIVERY_ERROR
    ? endedByDeleteText
    : `Failed: ${attempt.error ?? "delivery failed"}`;
}

/** Upstream's headline of one copy: who answered, that it reached the session's own
 *  conversation, why it failed, that it is queued, still going out, a BTW waiting, a repeat, or
 *  sent, with its mode. */
function copyStatus(
  answeredBy: Actor | undefined,
  latest: TargetedMessageAttempt | undefined,
  session: AgentPart,
  words: Words,
  retryRow: boolean
): { state: CopyState; status: string } {
  if (answeredBy !== undefined) {
    return { state: "answered", status: `Answered by ${words({ actor: answeredBy })}` };
  }
  if (latest === undefined) {
    return {
      state: "unsent",
      status: `Not sent to ${words(session)}: no delivery attempt was recorded.`,
    };
  }
  if (latest.acceptedAs === "user_turn") {
    return {
      state: "conversation",
      status: `Delivered to ${words(session)}'s conversation (${MODE_LABELS[latest.delivery]})`,
    };
  }
  if (latest.state === "failed") {
    const cause = failedText(latest);
    const guidance = retryRow ? failureGuidance(latest, "card") : undefined;
    return {
      state: "failed",
      status: guidance === undefined ? cause : withGuidance(cause, guidance),
    };
  }
  if (latest.state === "queued")
    return { state: "queued", status: sentence(queuedParts(session), words) };
  const mode = MODE_LABELS[latest.delivery];
  if (latest.state === "pending")
    return { state: "sending", status: `Sending to ${words(session)} (${mode})` };
  if (latest.delivery === "btw")
    return { state: "asking", status: `Asking ${words(session)} (${mode})` };
  if (latest.duplicate === true) return { state: "sent", status: duplicateText };
  return { state: "sent", status: `Sent to ${words(session)} (${mode})` };
}

/** One earlier attempt's line, naming the session it reached then. */
function attemptLine(attempt: TargetedMessageAttempt, session: AgentPart, words: Words): string {
  const reached = attempt.targetName ?? session;
  const what =
    attempt.state === "failed"
      ? failedText(attempt)
      : attempt.state === "queued"
        ? sentence(queuedParts(reached), words)
        : attempt.duplicate === true
          ? duplicateText
          : `${attempt.state === "pending" ? "Sending" : "Sent"} to ${words(reached)} (${MODE_LABELS[attempt.delivery]})`;
  return `Attempt ${attempt.attempt}: ${what}`;
}

/** The sends again a failed copy is offered, as upstream's retry row: the same mode while that
 *  repeat is safe, then BTW and Send instead, each with why the session cannot take it. */
function failedRetry(
  latest: TargetedMessageAttempt,
  capabilities: readonly string[] | undefined,
  session: AgentPart,
  words: Words
): RetryMode[] {
  const can = (mode: MessageDeliveryMode) => capabilities?.includes(mode) !== false;
  const no = (mode: MessageDeliveryMode, more = "") =>
    can(mode) ? undefined : `${words(session)} does not support ${MODE_LABELS[mode]}${more || "."}`;
  const offered: RetryMode[] = [];
  if (isSafeRetry(latest))
    offered.push({ mode: latest.delivery, label: "Retry", unsupported: no(latest.delivery) });
  if (latest.delivery !== "btw") {
    offered.push({ mode: "btw", label: `Use ${MODE_LABELS.btw} instead`, unsupported: no("btw") });
  }
  if (latest.delivery !== "steer") {
    offered.push({
      mode: "steer",
      label: `Use ${MODE_LABELS.steer} instead`,
      unsupported: no("steer", can("btw") ? ` — use ${MODE_LABELS.btw}.` : "."),
    });
  }
  return offered;
}

function recipientFacts(
  recipient: BroadcastRecipient,
  broadcastMode: MessageDeliveryMode,
  agents: readonly Agent[] | undefined,
  words: Words,
  now: number
): RecipientFacts {
  const session: AgentPart = { sessionId: recipient.session_id, storedTitle: undefined };
  const shown = recipient.replies ?? [];
  const answeredBy = shown.find((reply) => reply.author.kind === "session")?.author;
  const attempts = deliveryAttempts(recipient.message.deliveries ?? [], session);
  const latest = attempts.at(-1);
  const failed = answeredBy === undefined && latest?.state === "failed";
  // A pending attempt nobody came back to after the claim's lease, or none at all: only its own
  // mode is offered, since a repeat of that mode is recognised and another mode is a new send.
  const stranded =
    answeredBy === undefined &&
    latest?.state !== "sent" &&
    !failed &&
    (latest === undefined ||
      (latest.state === "pending" && now - Date.parse(latest.createdAt) > CLAIM_LEASE_MS));
  const strandedMode = latest?.delivery ?? broadcastMode;
  const capabilities = capabilitiesForTarget(recipient.message.target, agents);
  return {
    sessionId: recipient.session_id,
    messageId: recipient.message.id,
    ...copyStatus(answeredBy, latest, session, words, failed),
    earlier: attempts.slice(0, -1).map((attempt) => attemptLine(attempt, session, words)),
    at: latest === undefined ? undefined : new Date(latest.createdAt),
    retry:
      failed && latest !== undefined
        ? failedRetry(latest, capabilities, session, words)
        : stranded
          ? [{ mode: strandedMode, label: "Retry", unsupported: undefined }]
          : [],
    strandedGuidance: stranded ? strandedRetryGuidance(strandedMode, latest?.createdAt) : undefined,
    replies: shown.map((reply) => ({
      id: reply.id,
      author: reply.author,
      at: new Date(reply.created_at),
      body: {
        markdown: reply.body,
        tree: reply.body_tree,
        source: textSourceOf("message", reply.id, reply.issue_key),
      },
    })),
    shown,
  };
}

/** How many recipients answered: those whose thread holds a message the session wrote. */
function answeredCount(recipients: readonly BroadcastRecipient[]): number {
  return recipients.filter((recipient) =>
    (recipient.replies ?? []).some((reply) => reply.author.kind === "session")
  ).length;
}

/**
 * One broadcast under upstream's key, whose message events bring each delivery receipt and reply
 * in with no poll: what was sent, and where each recipient's copy got to. Each copy's retry reads
 * what its session can take from the agent list, while that list is current.
 */
export function useBroadcast(id: string): Read<BroadcastFacts> {
  const text = useAgentText();
  const { agents, current } = useAgents(true, true);
  return useRead(
    { queryKey: ["broadcast", id], queryFn: () => api.getBroadcast(id) },
    {
      select: (sent: BroadcastRead) => {
        const recipients = sent.recipients ?? [];
        // A mode this build has no word for retries as Send, as upstream's attempts read it.
        const mode = deliveryMode(sent.delivery) ?? "steer";
        const now = Date.now();
        return {
          id: sent.id,
          author: sent.author,
          mode: capabilityLabel(sent.delivery),
          at: new Date(sent.created_at),
          answered: answeredWords(answeredCount(recipients), recipients.length),
          body: { markdown: sent.body, tree: sent.body_tree },
          recipients: recipients.map((recipient) =>
            recipientFacts(recipient, mode, current ? agents : undefined, text.part, now)
          ),
          name: (sessionId: string) => text.sessionText(sessionId, undefined),
        };
      },
    }
  );
}

/** Marks a recipient's replies read, as upstream does for the thread its row shows. */
export function useRecipientRepliesRead(recipient: RecipientFacts): void {
  useMarkShownRepliesRead(recipient.sessionId, recipient.shown);
}

/** A send of a recipient's copy again, in one mode; the broadcast is read again once it lands. */
export function useRecipientRetry(recipient: RecipientFacts): RecordWrite<MessageDeliveryMode> {
  const client = useQueryClient();
  const text = useAgentText();
  const name = text.sessionText(recipient.sessionId, undefined);
  return useWrite({
    inline: true,
    label: (mode: MessageDeliveryMode) => `Delivery to ${name} again, as ${MODE_LABELS[mode]}`,
    method: "POST",
    write: (mode, bounds) => api.createMessageDelivery(recipient.messageId, mode, bounds),
    onSuccess: () => void client.invalidateQueries({ queryKey: ["broadcast"] }),
    text: () => ({
      what: `the delivery to ${name}`,
      refused: (error) => apiErrorMessage(error, `Could not send to ${name} again.`),
    }),
  });
}

/** Whether an item of the address's state is a session the send left out. */
function isExclusion(item: unknown): item is BroadcastExclusion {
  return (
    typeof item === "object" &&
    item !== null &&
    typeof Reflect.get(item, "reason") === "string" &&
    typeof Reflect.get(item, "session_id") === "string" &&
    typeof Reflect.get(item, "title") === "string"
  );
}

/** The sessions a send left out, as the composer hands them over when it moves to the broadcast:
 *  they are no fact of the broadcast, so only the sender sees them, once. One line, or none. */
export function useExcludedLine(state: unknown): string | undefined {
  const text = useAgentText();
  if (typeof state !== "object" || state === null) return undefined;
  const held: unknown = Reflect.get(state, "excluded");
  const excluded = Array.isArray(held) ? held.filter(isExclusion) : [];
  if (excluded.length === 0) return undefined;
  const parts = excludedParts(
    excluded.map((item) => ({
      reason: item.reason,
      sessionId: item.session_id,
      storedTitle: item.title,
    }))
  );
  return `${sentence(parts, text.part)}. Nothing was sent to them.`;
}
