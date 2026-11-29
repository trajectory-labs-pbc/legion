import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  type AgentStreamMessage,
  type AgentStreamToolResult,
  DELIVERY_CAPABILITIES,
  type Message,
  type MessageDeliveryMode,
} from "@/upstream/contract";
import {
  type AgentStreamStatus,
  useAgentRegistry,
  useAgentStream,
  useAgents,
  useAgentText,
  useLiveFollow,
  useLiveViews,
  useMarkRepliesRead,
  useSessionSends,
} from "@/upstream/data-hooks";
import {
  type AgentConversation,
  compareTimestamps,
  type DispatchTurn,
  deliveryModesOf,
  dispatchTurns,
  type HeldSend,
  isShellCommandReport,
  isViewer,
  MODE_LABELS,
  noDeliveryLine,
  postDeletion,
  storedMessages,
  turnSaysBody,
} from "@/upstream/logic/agents";
import { contextShare } from "@/upstream/logic/context";
import { agentMessagesQuery } from "@/upstream/queries";

import {
  type ListFact,
  livePresence,
  type Presence,
  type RunState,
  type SilenceTexts,
  silenceTexts,
} from "./agent-presence";
import { useSession } from "./session";

export type { AgentStreamStatus } from "@/upstream/data-hooks";
/** The words a corrected message is marked with: "edited", "Deleted", "Deleted by". */
export { POST_MARK_WORDS } from "@/upstream/logic/agents";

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

/** One turn of the conversation, as the view draws it. `person` is the reader's own message;
 *  `other` is one someone else sent the session, a person or another agent. */
export interface Turn {
  readonly key: string;
  readonly from: "agent" | "person" | "other";
  readonly author: string;
  readonly at: Date;
  readonly parts: readonly TurnPart[];
  readonly state?: TurnState;
  /** The person's message not yet made that this turn shows, which its controls act on. */
  readonly held?: HeldSend;
  /** The `provider/model` that wrote the agent's streamed turn, when its host reported one. */
  readonly model?: string;
  /** The agent is still writing this turn. */
  readonly writing?: boolean;
  /** The issue someone else's message was sent on. */
  readonly issue?: string;
  /** The session's reply through Dispatch, not a turn it streamed. */
  readonly viaDispatch?: boolean;
  /** Its author replaced the stored message's text. */
  readonly edited?: boolean;
  /** Its author deleted the stored message: when, and by whom, named. Its text is gone. */
  readonly deleted?: { readonly at: Date; readonly by: string | undefined };
}

/** What the turns read of a message Dispatch keeps. */
type StoredMessage = Pick<
  Message,
  | "id"
  | "author"
  | "body"
  | "created_at"
  | "in_reply_to"
  | "issue_key"
  | "edited_at"
  | "deleted_at"
  | "deleted_by"
>;

type Actor = Message["author"];

/**
 * Whether a streamed user turn is the stored message it names, and which of the two it is: the
 * report of the person's `!command`, or a turn that says what they wrote. Anything else shows
 * beside the stored copy, since a tag is no licence to put words in a person's mouth. Upstream's
 * rule (`AgentRuntimeThread`'s `takesOverStored`), read through its own two checks.
 */
function takesOverStored(turn: DispatchTurn, body: string): "no" | "report" | "says-body" {
  if (isShellCommandReport(turn.text, body)) return "report";
  return turnSaysBody(turn, body) ? "says-body" : "no";
}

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
 * keeps of the messages to and from the session, and the reader's messages not yet sent. This is
 * upstream's assembly (`AgentRuntimeThread`):
 *
 * - A person's stored message the session took as its own user turn shows once, where the
 *   session took it and still naming who wrote it, but only when the turn says what they wrote
 *   or reports their `!command`; a forged tag hides nothing.
 * - The session's reply to a `!command` whose report the stream took over is that report again,
 *   so it is drawn nowhere.
 * - The session's own stored message is its reply through Dispatch; the reader's is theirs; any
 *   other names its author and its issue.
 * - Stored messages keep their microsecond order, and the merge with the stream by milliseconds
 *   is stable.
 *
 * A message that arrived while the agent's turn still runs, and that the agent has not taken,
 * is queued.
 */
export function conversationTurns({
  conversation,
  stored,
  pending,
  sessionId,
  agentName,
  viewer,
  nameOf,
}: {
  conversation: AgentConversation;
  stored: readonly StoredMessage[];
  pending: readonly HeldSend[];
  sessionId: string;
  agentName: string;
  viewer: string | undefined;
  /** An actor's name, as Dispatch names it everywhere. */
  nameOf: (actor: Actor) => string;
}): Turn[] {
  const people = new Map(
    stored.flatMap((message) => (message.author.kind === "user" ? [[message.id, message]] : []))
  );
  const turns = dispatchTurns(conversation);
  const taken = new Set<string>();
  const reported = new Set<string>();
  /** Who wrote a message, as the turn draws them: the reader's own, or someone else's. */
  const whose = (actor: Actor, issue: string | null) =>
    isViewer(actor, viewer)
      ? ({ from: "person", author: "You" } as const)
      : ({ from: "other", author: nameOf(actor), ...(issue === null ? {} : { issue }) } as const);
  const streamed = conversation.messages.map((message): Turn => {
    const base = {
      at: new Date(message.at),
      parts: streamedParts(message, conversation.results),
    };
    if (message.role === "assistant") {
      return {
        ...base,
        key: `stream:${message.id}`,
        from: "agent",
        author: agentName,
        ...(message.model === undefined ? {} : { model: message.model }),
        ...(message.streaming ? { writing: true } : {}),
      };
    }
    const turn = turns.get(message.id);
    const source = people.get(turn?.dispatchMessageId ?? "");
    const takeover =
      turn === undefined || source === undefined ? "no" : takesOverStored(turn, source.body);
    if (source === undefined || takeover === "no") {
      return { ...base, key: `stream:${message.id}`, from: "person", author: "You" };
    }
    taken.add(source.id);
    if (takeover === "report") reported.add(source.id);
    return { ...base, key: `dispatch:${source.id}`, ...whose(source.author, source.issue_key) };
  });
  const working = conversation.messages.find(
    (message) => message.role === "assistant" && message.streaming
  );
  const kept = stored
    .filter((message) => {
      if (taken.has(message.id)) return false;
      const fromSession = message.author.kind === "session" && message.author.id === sessionId;
      return !(fromSession && message.in_reply_to !== null && reported.has(message.in_reply_to));
    })
    .sort((left, right) => compareTimestamps(left.created_at, right.created_at))
    .map((message): Turn => {
      const fromSession = message.author.kind === "session" && message.author.id === sessionId;
      const at = new Date(message.created_at);
      const deleted = postDeletion(message);
      return {
        key: `dispatch:${message.id}`,
        ...(fromSession
          ? { from: "agent", author: agentName, viaDispatch: true }
          : whose(message.author, message.issue_key)),
        at,
        parts: deleted === null ? [{ kind: "text", key: message.id, text: message.body }] : [],
        ...(deleted === null
          ? {}
          : {
              deleted: {
                at: new Date(deleted.at),
                by: deleted.by === null ? undefined : nameOf(deleted.by),
              },
            }),
        ...(deleted === null && message.edited_at !== null ? { edited: true } : {}),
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
      held,
    })
  );
  return [...streamed, ...kept, ...unsent]
    .filter((turn) => turn.parts.length > 0 || turn.deleted !== undefined)
    .sort((left, right) => left.at.getTime() - right.at.getTime());
}

/** Where each mode stands in the picker, as upstream's live view orders them: Send first, since
 *  it is Enter at the session's terminal, then Aside, then BTW. */
const MODE_ORDER: Record<MessageDeliveryMode, number> = { steer: 0, aside: 1, btw: 2 };

/** One mode the picker offers, with the word upstream names it by everywhere. */
export interface DeliveryOption {
  readonly value: MessageDeliveryMode;
  readonly label: string;
}

/**
 * The modes a person can send to a session in, and the one a send goes in, by upstream's rules:
 * the modes the session lists, in `MODE_ORDER`; every mode while the session list is not current
 * (loading, refilling, unreachable), rather than what an old list says; Aside alone for a session
 * that lists none, or that a current list does not hold, so a send to it records a failed
 * attempt. `noDelivery` says that, with why, only of a session a current list holds
 * (`capabilities` is undefined for one it does not), so it never names a session the list has
 * not read. The person's pick holds only while the session still offers it.
 */
export function deliveryChoice({
  capabilities,
  current,
  picked,
}: {
  capabilities: readonly string[] | undefined;
  current: boolean;
  picked: MessageDeliveryMode | null;
}): { modes: DeliveryOption[]; mode: MessageDeliveryMode; noDelivery: string | undefined } {
  const listed = deliveryModesOf(current ? (capabilities ?? []) : DELIVERY_CAPABILITIES).sort(
    (left, right) => MODE_ORDER[left] - MODE_ORDER[right]
  );
  const values: MessageDeliveryMode[] = listed.length === 0 ? ["aside"] : listed;
  const mode = picked !== null && values.includes(picked) ? picked : (values[0] ?? "aside");
  return {
    modes: values.map((value) => ({ value, label: MODE_LABELS[value] })),
    mode,
    noDelivery: current && capabilities !== undefined ? noDeliveryLine(capabilities) : undefined,
  };
}

/** A session's context window as the view draws it: the figures, and the share they make. */
function contextOf(usage: AgentConversation["context"]) {
  const share = contextShare(usage);
  return usage === undefined || share === undefined
    ? undefined
    : { tokens: usage.tokens, contextWindow: usage.contextWindow, share };
}

/** Where the read of the live session list stands: a list came back, or the read failed
 *  because the list is refilling, or it has not answered yet, or the listener is unreachable. */
export type ListRead = "current" | "refilling" | "loading" | "unreachable";

/**
 * A session's live conversation and the person's sends to it: upstream's live stream, the
 * messages Dispatch keeps, and the session's held sends. The draft is the live view's, so it
 * outlives the view. Only the view in front marks the session's replies read.
 */
export function useAgentConversation(sessionId: string, front: boolean) {
  const stream = useAgentStream(sessionId);
  const stored = useQuery(agentMessagesQuery(sessionId));
  useMarkRepliesRead(sessionId, front ? stored.data : undefined);
  // One per message of the reader's the session accepted: their own send takes them back to the
  // live end (`useTranscriptFollow`).
  const [ownSendCount, setOwnSendCount] = useState(0);
  const sends = useSessionSends(sessionId, () => setOwnSendCount((count) => count + 1));
  const session = useSession();
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const text = useAgentText();
  const agentName = text.sessionText(sessionId, undefined);
  const list = useAgents(true, true);
  const runState: RunState = useAgentRegistry(true).state(sessionId);
  const agent = list.agents.find((row) => row.session_id === sessionId);
  const [picked, setPicked] = useState<MessageDeliveryMode | null>(null);
  const { modes, mode, noDelivery } = deliveryChoice({
    capabilities: agent === undefined ? undefined : (agent.capabilities ?? []),
    current: list.current,
    picked,
  });

  // Only a session the view has seen listed can leave the list. Kept by id, so a view moved to
  // another session starts with nothing seen.
  const [seenListed, setSeenListed] = useState<string | null>(null);
  if (agent !== undefined && seenListed !== sessionId) setSeenListed(sessionId);
  const listFact: ListFact | undefined =
    agent?.state === "unresponsive"
      ? "unresponsive"
      : agent === undefined && seenListed === sessionId
        ? "gone"
        : undefined;
  const presence: Presence | undefined = livePresence(stream.status, listFact);
  const silence: SilenceTexts | undefined = silenceTexts(stream.responding === false, listFact);
  const listRead: ListRead = list.current
    ? "current"
    : list.refilling
      ? "refilling"
      : list.isPending
        ? "loading"
        : "unreachable";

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
    nameOf: (actor) => text.label(actor),
  });
  return {
    agentName,
    /** Whether the session runs, which the mark beside its name shows. */
    runState,
    status: stream.status satisfies AgentStreamStatus,
    presence,
    silence,
    listRead,
    /** When the session was last seen, while the list holds it as having missed its heartbeats. */
    unresponsive:
      agent?.state === "unresponsive"
        ? { lastSeen: agent.last_seen === undefined ? undefined : new Date(agent.last_seen) }
        : undefined,
    /** How full the session's context window is, from its newest `context` frame: undefined
     *  for a session that reported none, or whose figures make no share. */
    context: contextOf(stream.conversation.context),
    ownSendCount,
    /** One per rebuild of the whole transcript from the session's replay. */
    replayCount: stream.replays,
    /** Dispatch could not read the messages it keeps for the session. */
    storedFailed: stored.isError,
    turns,
    draft,
    setDraft,
    /** The modes the session takes, the one a send goes in, and the person's pick. */
    delivery: { modes, mode, pick: setPicked, label: MODE_LABELS[mode] },
    /** Why the session takes no message, for a listed session whose list holds no mode. */
    noDelivery,
    /** Retry, Discard and Stop trying of a message not yet made (`Turn.held`). */
    sends: { retry: sends.retry, discard: sends.discard, stop: sends.stop },
    /** Sends the draft as one message of its own, behind any still being tried. */
    send: () => {
      const body = draft.trim();
      if (body === "") return;
      sends.send(["agent-live", sessionId], body, mode);
      setDraft("");
    },
  };
}

/**
 * Where the reader is in the transcript: upstream's live-view follow (`useLiveFollow`), over the
 * turns as the view draws them, each under its key in `data-message-id`. The view follows the
 * live end while the reader is there and counts the turns that arrive while they read back; their
 * own send, and a jump, take them to the end; a rebuild from the session's replay keeps the turn
 * they were on; and their place is the live view's, so it outlives a sleep.
 */
export function useTranscriptFollow({
  sessionId,
  front,
  turns,
  ownSendCount,
  replayCount,
}: {
  sessionId: string;
  front: boolean;
  turns: readonly Turn[];
  ownSendCount: number;
  replayCount: number;
}) {
  const views = useLiveViews();
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  // Read once: the shell mounts one view per session, so the hook never changes session.
  const [initialPlace] = useState(() => views.place(sessionId));
  // A new array only when the keys change, as the hook's effects key on it.
  const joined = turns.map((turn) => turn.key).join("\n");
  const contentIds = useMemo(() => (joined === "" ? [] : joined.split("\n")), [joined]);
  const follow = useLiveFollow({
    contentIds,
    front,
    initialPlace,
    onPlace: (place) => views.setPlace(sessionId, place),
    ownSendCount,
    replayCount,
    viewport,
  });
  return { ...follow, viewportRef: setViewport };
}
