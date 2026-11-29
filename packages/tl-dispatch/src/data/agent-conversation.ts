import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import type {
  AgentStreamMessage,
  AgentStreamToolResult,
  Message,
  MessageDeliveryMode,
} from "@/upstream/contract";
import {
  type AgentStreamStatus,
  useAgentStream,
  useAgents,
  useAgentText,
  useLiveViews,
  useMarkRepliesRead,
  useSessionSends,
} from "@/upstream/data-hooks";
import { type AgentConversation, type HeldSend, storedMessages } from "@/upstream/logic/agents";
import { agentMessagesQuery } from "@/upstream/queries";

import { useSession } from "./session";

export type { AgentStreamStatus } from "@/upstream/data-hooks";

/** One part of a turn: its text, its reasoning, or a tool call with what it returned. */
export type TurnPart =
  | { readonly kind: "text"; readonly key: string; readonly text: string }
  | {
      readonly kind: "reasoning";
      readonly key: string;
      readonly text: string;
      /** The turn is still writing it: it is the turn's last part, and the turn streams. */
      readonly thinking: boolean;
    }
  | {
      readonly kind: "tool";
      readonly key: string;
      readonly name: string;
      readonly summary: string;
      readonly input: string;
      readonly output: string | undefined;
      readonly state: "running" | "done" | "failed";
    };

/** Where a person's message stands before the agent has it. */
export type TurnState = "queued" | "sending" | "late" | "not-sent";

/** One turn of the conversation, as the view draws it. */
export interface Turn {
  readonly key: string;
  readonly from: "agent" | "person";
  readonly author: string;
  readonly at: Date;
  readonly parts: readonly TurnPart[];
  readonly state?: TurnState;
  /** The `provider/model` that wrote the agent's streamed turn, when its host reported one. */
  readonly model?: string;
  /** The agent is still writing this turn. */
  readonly writing?: boolean;
}

/** What the turns read of a message Dispatch keeps. */
type StoredMessage = Pick<Message, "id" | "author" | "body" | "created_at">;

/** The longest argument summary a tool call's line shows. */
const SUMMARY_CHARS = 80;

/** A tool call's arguments in a few words: its first string argument (a command, a path, a
 *  query), else the arguments on one line. */
export function argumentSummary(argsText: string): string {
  let first: string | undefined;
  try {
    const parsed: unknown = JSON.parse(argsText);
    if (typeof parsed === "object" && parsed !== null) {
      first = Object.values(parsed).find((value): value is string => typeof value === "string");
    }
  } catch {
    first = undefined;
  }
  const line = (first ?? argsText).replace(/\s+/g, " ").trim();
  return line.length > SUMMARY_CHARS ? `${line.slice(0, SUMMARY_CHARS - 1)}…` : line;
}

function toolState(
  result: AgentStreamToolResult | undefined,
  streaming: boolean
): "running" | "done" | "failed" {
  if (result === undefined) return streaming ? "running" : "done";
  return result.isError ? "failed" : "done";
}

function streamedParts(
  message: AgentStreamMessage,
  results: AgentConversation["results"]
): TurnPart[] {
  return message.parts.flatMap((part, index): TurnPart[] => {
    const key = `${message.id}:${index}`;
    if (part.type === "text")
      return part.text.trim() === "" ? [] : [{ kind: "text", key, text: part.text }];
    if (part.type === "reasoning") {
      const thinking = message.streaming && index === message.parts.length - 1;
      return part.text.trim() === "" && !thinking
        ? []
        : [{ kind: "reasoning", key, text: part.text, thinking }];
    }
    const result = results[part.toolCallId];
    return [
      {
        kind: "tool",
        key,
        name: part.toolName,
        summary: argumentSummary(part.argsText),
        input: part.argsText,
        output: result?.output,
        state: toolState(result, message.streaming),
      },
    ];
  });
}

const HELD_STATES: Record<HeldSend["status"], TurnState> = {
  waiting: "queued",
  sending: "sending",
  late: "late",
  refused: "not-sent",
};

/**
 * The turns of a session's conversation, oldest first: what the session streams, what Dispatch
 * keeps of the messages between the person and the session, and the person's messages not yet
 * sent. A stored message the stream already shows as the session's own user turn shows once. A
 * person's message that arrived while the agent's turn still runs, and that the agent has not
 * taken yet, is queued.
 */
export function conversationTurns({
  conversation,
  stored,
  pending,
  sessionId,
  agentName,
  viewer,
}: {
  conversation: AgentConversation;
  stored: readonly StoredMessage[];
  pending: readonly HeldSend[];
  sessionId: string;
  agentName: string;
  viewer: string | undefined;
}): Turn[] {
  const taken = new Set(
    conversation.messages.flatMap((message) =>
      message.dispatchMessageId === undefined ? [] : [message.dispatchMessageId]
    )
  );
  const streamed = conversation.messages.map(
    (message): Turn => ({
      key: `stream:${message.id}`,
      from: message.role === "assistant" ? "agent" : "person",
      author: message.role === "assistant" ? agentName : "You",
      at: new Date(message.at),
      parts: streamedParts(message, conversation.results),
      ...(message.role === "assistant" && message.model !== undefined
        ? { model: message.model }
        : {}),
      ...(message.role === "assistant" && message.streaming ? { writing: true } : {}),
    })
  );
  const working = conversation.messages.find(
    (message) => message.role === "assistant" && message.streaming
  );
  const kept = stored
    .filter((message) => !taken.has(message.id))
    .map((message): Turn => {
      const fromSession = message.author.kind === "session" && message.author.id === sessionId;
      const at = new Date(message.created_at);
      const mine =
        message.author.kind === "user" && message.author.id.toLowerCase() === viewer?.toLowerCase();
      return {
        key: `dispatch:${message.id}`,
        from: fromSession ? "agent" : "person",
        author: fromSession ? agentName : mine ? "You" : message.author.id,
        at,
        parts: [{ kind: "text", key: message.id, text: message.body }],
        ...(!fromSession && working !== undefined && at.getTime() >= working.at
          ? { state: "queued" as const }
          : {}),
      };
    });
  const unsent = pending.map(
    (held): Turn => ({
      key: `held:${held.id}`,
      from: "person",
      author: "You",
      at: new Date(held.pressedAt),
      parts: [{ kind: "text", key: `held:${held.id}`, text: held.draft.draft.body }],
      state: HELD_STATES[held.status],
    })
  );
  return [...streamed, ...kept, ...unsent]
    .filter((turn) => turn.parts.length > 0)
    .sort((left, right) => left.at.getTime() - right.at.getTime());
}

/** The order a session's delivery modes are offered in: Send, then Aside, then BTW. */
const MODES: readonly MessageDeliveryMode[] = ["steer", "aside", "btw"];

/**
 * A session's live conversation and the person's sends to it: upstream's live stream, the
 * messages Dispatch keeps, and the session's held sends. The draft is the live view's, so it
 * outlives the view. Only the view in front marks the session's replies read.
 */
export function useAgentConversation(sessionId: string, front: boolean) {
  const stream = useAgentStream(sessionId);
  const stored = useQuery(agentMessagesQuery(sessionId));
  useMarkRepliesRead(sessionId, front ? stored.data : undefined);
  const sends = useSessionSends(sessionId);
  const session = useSession();
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const agentName = useAgentText().sessionText(sessionId, undefined);
  const agent = useAgents(true, true).agents.find((row) => row.session_id === sessionId);
  const capabilities = agent?.capabilities ?? [];
  const mode = MODES.find((candidate) => capabilities.includes(candidate)) ?? "aside";

  const views = useLiveViews();
  const [draft, setDraftState] = useState(() => views.draft(sessionId));
  const setDraft = (text: string) => {
    setDraftState(text);
    views.setDraft(sessionId, text);
  };

  const turns = conversationTurns({
    conversation: stream.conversation,
    stored: storedMessages(stored.data ?? []),
    pending: sends.pending,
    sessionId,
    agentName,
    viewer,
  });
  const working = stream.conversation.messages.some(
    (message) => message.role === "assistant" && message.streaming
  );
  return {
    agentName,
    status: stream.status satisfies AgentStreamStatus,
    working,
    turns,
    draft,
    setDraft,
    /** Sends the draft as one message of its own, behind any still being tried. */
    send: () => {
      const body = draft.trim();
      if (body === "") return;
      sends.send(["agent-live", sessionId], body, mode);
      setDraft("");
    },
  };
}
