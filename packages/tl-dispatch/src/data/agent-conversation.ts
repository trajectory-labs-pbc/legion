import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  type Agent,
  type AgentStreamCommand,
  type AgentStreamMessage,
  type AgentStreamToolResult,
  DELIVERY_CAPABILITIES,
  type Message,
  type MessageDeliveryMode,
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
import {
  type AgentConversation,
  deliveryModesOf,
  type HeldSend,
  MODE_LABELS,
  noDeliveryLine,
  sessionCommands,
  storedMessages,
} from "@/upstream/logic/agents";
import { agentMessagesQuery } from "@/upstream/queries";

import { contextWindow } from "./context-window";
import { type Edit, REFERENCE_HINT, useReferencePicker } from "./reference-picker";
import { useSession } from "./session";
import { useSessionSettings } from "./session-settings";
import { useSlashCommands } from "./slash-commands";

export type { AgentStreamStatus } from "@/upstream/data-hooks";

/** One part of a turn: its text, or a tool call with what it returned. */
export type TurnPart =
  | { readonly kind: "text"; readonly key: string; readonly text: string }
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
  /** The person's message not yet made that this turn shows, which its controls act on. */
  readonly held?: HeldSend;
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
    if (part.type === "reasoning") return [];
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
      held,
    })
  );
  return [...streamed, ...kept, ...unsent]
    .filter((turn) => turn.parts.length > 0)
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
 * attempt. `warning` says that, with why, only of a session a current list holds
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
}): { modes: DeliveryOption[]; mode: MessageDeliveryMode; warning: string | undefined } {
  const listed = deliveryModesOf(current ? (capabilities ?? []) : DELIVERY_CAPABILITIES).sort(
    (left, right) => MODE_ORDER[left] - MODE_ORDER[right]
  );
  const values: MessageDeliveryMode[] = listed.length === 0 ? ["aside"] : listed;
  const mode = picked !== null && values.includes(picked) ? picked : (values[0] ?? "aside");
  return {
    modes: values.map((value) => ({ value, label: MODE_LABELS[value] })),
    mode,
    warning: current && capabilities !== undefined ? noDeliveryLine(capabilities) : undefined,
  };
}

/** What the empty box says, as upstream's live view words it: who a message goes to and as what,
 *  or, while a switch of the session's model waits for its answer, that Send holds for it. */
export function composerPlaceholder({
  agentName,
  mode,
  switching,
  commands,
}: {
  agentName: string;
  mode: MessageDeliveryMode;
  switching: boolean;
  /** Whether `/` lists the session's commands here. */
  commands: boolean;
}): string {
  return switching
    ? "Waiting for the session to answer the switch…"
    : `Message ${agentName} — delivered as ${MODE_LABELS[mode]}${commands ? ", / for commands" : ""}…`;
}

/** Where the session runs, as the row under upstream's box shows it: the machine and the working
 *  directory of a session the live list holds; that it may have ended, for one a current list
 *  does not hold; and nothing while the list is not current, since its absence says nothing. */
export type SessionPlace =
  | { readonly kind: "listed"; readonly host: string; readonly dir: string }
  | { readonly kind: "unlisted" };

export function sessionPlace(
  agent: Pick<Agent, "host" | "dir"> | undefined,
  current: boolean
): SessionPlace | undefined {
  if (agent !== undefined) return { kind: "listed", host: agent.host, dir: agent.dir };
  return current ? { kind: "unlisted" } : undefined;
}

/** The commands `/` lists: the session's own, but none in a BTW, a side question the session
 *  answers rather than input it runs, and none for a session that sent no list. */
export function offeredCommands(
  listed: readonly AgentStreamCommand[] | undefined,
  mode: MessageDeliveryMode
): readonly AgentStreamCommand[] | undefined {
  return mode === "btw" || listed === undefined || listed.length === 0 ? undefined : listed;
}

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
  const agents = useAgents(true, true);
  const agent = agents.agents.find((row) => row.session_id === sessionId);
  const [picked, setPicked] = useState<MessageDeliveryMode | null>(null);
  const { modes, mode, warning } = deliveryChoice({
    capabilities: agent === undefined ? undefined : (agent.capabilities ?? []),
    current: agents.current,
    picked,
  });

  const settings = useSessionSettings({ sessionId, agentName, stream, stored: stored.data });

  const views = useLiveViews();
  const [draft, setDraftState] = useState(() => views.draft(sessionId));
  const setDraft = (text: string) => {
    setDraftState(text);
    views.setDraft(sessionId, text);
  };
  const commands = offeredCommands(sessionCommands(stream.conversation), mode);
  const [caret, setCaret] = useState(0);
  // A pick's new caret, placed once the box holds the new text: a new key moves it.
  const [placed, setPlaced] = useState({ at: 0, key: 0 });
  const slash = useSlashCommands({ text: draft, caret, commands });
  const references = useReferencePicker({ text: draft, caret });
  const write = (edit: Edit | undefined) => {
    if (edit === undefined) return;
    setDraft(edit.text);
    setPlaced((previous) => ({ at: edit.caret, key: previous.key + 1 }));
  };
  /** Whether an open list took `key`, which then never reaches Send. */
  const take = (taken: Edit | boolean) => {
    if (typeof taken === "object") write(taken);
    return taken !== false;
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
    /** The modes the session takes, the one a send goes in, and the person's pick. */
    delivery: { modes, mode, pick: setPicked },
    placeholder: composerPlaceholder({
      agentName,
      mode,
      switching: settings.pending,
      commands: commands !== undefined,
    }),
    /** The `/` list for the token the caret sits in. */
    slash: {
      rows: slash.rows,
      open: slash.open,
      active: slash.active,
      highlight: slash.highlight,
      pick: (index: number) => write(slash.pick(index)),
    },
    /** The reference picker `@`, `#` or `[[` opens at the caret. */
    references: {
      open: references.open,
      rows: references.rows,
      active: references.active,
      notes: references.notes,
      highlight: references.highlight,
      openParts: references.openParts,
      pick: (index: number) => write(references.pick(index)),
    },
    /** Whether the open list took `key`, which then never reaches Send. The box shows one list,
     *  the reference picker where both would open. */
    press: (key: string): boolean =>
      take(references.open ? references.press(key) : slash.press(key)),
    /** The line under the box: how each door opens, and who a pick tells. */
    hint: REFERENCE_HINT,
    /** The machine and directory the session runs in, or that it may have ended. */
    place: sessionPlace(agent, agents.current),
    /** How full the session's context window is, from its newest figures. */
    context: contextWindow(stream.conversation.context),
    caret: { follow: setCaret, placed },
    /** Why the session takes no message, for a listed session whose list holds no mode. */
    noDelivery: warning,
    /** Retry, Discard and Stop trying of a message not yet made (`Turn.held`). */
    sends: { retry: sends.retry, discard: sends.discard, stop: sends.stop },
    /** The session's model and thinking level, and the switch of them. */
    settings,
    /** Whether Send takes the draft: it holds while a switch waits for the session's answer, so
     *  the next message reaches the session after the switch. */
    canSend: draft.trim() !== "" && !settings.pending,
    /** Sends the draft as one message of its own, behind any still being tried. */
    send: () => {
      const body = draft.trim();
      if (body === "" || settings.pending) return;
      sends.send(["agent-live", sessionId], body, mode);
      setDraft("");
    },
  };
}
