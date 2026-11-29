import { RecordHeader } from "@legion/ui/blocks/record-header";
import { RecordTitle } from "@legion/ui/blocks/record-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Alert, AlertTitle } from "@legion/ui/components/alert";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { MessagesSquareIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  type AgentStreamStatus,
  type Turn,
  type TurnState,
  useAgentConversation,
} from "@/data/agent-conversation";
import { heldSendLine } from "@/data/held-send";
import { listKeys } from "@/data/list-keys";
import {
  Composer,
  Message,
  MessageList,
  PendingSendLine,
  ToolCallLine,
  TurnsSkeleton,
} from "@/parts/conversation";
import { Markdown } from "@/parts/markdown";
import { AgentBreadcrumb, RecordCopies } from "@/parts/refs";

import { ComposerLines, ComposerTools, composerList } from "./composer-tools";

const STATUS_WORDS: Record<AgentStreamStatus, string> = {
  connecting: "Connecting",
  live: "Live",
  "not-answering": "Not answering",
  reconnecting: "Reconnecting",
  unavailable: "Conversation unavailable",
};

const STATE_WORDS: Record<TurnState, string> = {
  queued: "Queued",
  sending: "Sending",
  late: "Still sending",
  "not-sent": "Not sent",
};

const useConversationActions = defineActions(
  appCatalog,
  "conversation",
  ({ send, canSend }: { send: () => void; canSend: boolean }) => ({
    send: { run: send, enabled: canSend },
  })
);

/** The conversation's commands, registered only by the view in front. */
function ConversationCommands(props: { send: () => void; canSend: boolean }): null {
  useRegisterCommands(appCatalog, "conversation", useConversationActions(props));
  return null;
}

type Sends = ReturnType<typeof useAgentConversation>["sends"];

/** Where a message not yet made stands, with Retry, Discard or Stop trying as it allows. */
function HeldSendState({
  held,
  sends,
}: {
  held: NonNullable<Turn["held"]>;
  sends: Sends;
}): ReactNode {
  const line = heldSendLine(held);
  return (
    <PendingSendLine
      failed={line.failed}
      onDiscard={line.discard ? () => sends.discard(held) : undefined}
      onRetry={line.retry ? () => sends.retry(held) : undefined}
      stop={
        line.stop === undefined
          ? undefined
          : { onStop: () => sends.stop(held), stopping: line.stop === "stopping" }
      }
      text={line.text}
    />
  );
}

function TurnView({ turn, now, sends }: { turn: Turn; now: Date; sends: Sends }): ReactNode {
  return (
    <Message
      from={turn.from}
      name={turn.author}
      state={
        turn.held !== undefined ? (
          <HeldSendState held={turn.held} sends={sends} />
        ) : turn.state === undefined ? undefined : (
          <Text
            className={turn.state === "not-sent" ? "text-danger" : undefined}
            size="caption"
            tone={turn.state === "not-sent" ? undefined : "muted"}
          >
            {STATE_WORDS[turn.state]}
          </Text>
        )
      }
      time={<Time now={now} value={turn.at} />}
    >
      {turn.parts.map((part) =>
        part.kind === "text" ? (
          <Markdown key={part.key} markdown={part.text} />
        ) : (
          <ToolCallLine
            input={part.input}
            key={part.key}
            name={part.name}
            output={part.output}
            state={part.state}
            summary={part.summary}
          />
        )
      )}
    </Message>
  );
}

/**
 * The live conversation with one agent: its turns as the session streams them beside what
 * Dispatch keeps, and the message box at the foot. The shell keeps the view mounted while it
 * lingers behind another page (`front` is false then), so only the view in front registers its
 * keys, its copy buttons' among them (RF4). It opens at its newest turn, so its bar names the agent
 * from the start (IV4), and while it connects it shows still turns (ES4).
 */
export function AgentConversation({
  sessionId,
  front,
}: {
  sessionId: string;
  front: boolean;
}): ReactNode {
  const conversation = useAgentConversation(sessionId, front);
  const listId = useId();
  const hintId = useId();
  const now = new Date();
  const status = conversation.working ? "Working" : STATUS_WORDS[conversation.status];
  return (
    <section className="flex min-h-0 flex-1 flex-col" data-testid="fork-agent-conversation">
      {front ? (
        <ConversationCommands canSend={conversation.canSend} send={conversation.send} />
      ) : null}
      <RecordHeader
        breadcrumb={<AgentBreadcrumb name={conversation.agentName} />}
        end={
          <>
            <Text size="caption" tone="muted">
              {status}
            </Text>
            {front ? <RecordCopies id={sessionId} title={conversation.agentName} /> : null}
          </>
        }
      />
      <MessageList
        label={`Conversation with ${conversation.agentName}`}
        title={<RecordTitle>{conversation.agentName}</RecordTitle>}
      >
        {conversation.turns.length === 0 && conversation.status === "connecting" ? (
          <TurnsSkeleton label={`Loading the conversation with ${conversation.agentName}`} />
        ) : conversation.turns.length === 0 ? (
          <EmptyState
            description="This agent's next turn appears here as it happens."
            icon={<MessagesSquareIcon />}
            title="Nothing yet"
          />
        ) : (
          conversation.turns.map((turn) => (
            <TurnView key={turn.key} now={now} sends={conversation.sends} turn={turn} />
          ))
        )}
      </MessageList>
      <Composer
        below={
          <ComposerLines
            hint={{ id: hintId, text: conversation.hint }}
            notice={conversation.settings.notice}
            place={conversation.place}
            status={conversation.settings.status}
          />
        }
        label={`Message ${conversation.agentName}`}
        notice={
          conversation.noDelivery === undefined &&
          conversation.settings.refusal === undefined ? undefined : (
            <>
              {conversation.noDelivery === undefined ? null : (
                <Alert size="compact" variant="warning">
                  <AlertTitle>{conversation.noDelivery}</AlertTitle>
                </Alert>
              )}
              {conversation.settings.refusal === undefined ? null : (
                <Alert size="compact" variant="danger">
                  <AlertTitle>{conversation.settings.refusal}</AlertTitle>
                </Alert>
              )}
            </>
          )
        }
        caret={conversation.caret.placed}
        describedBy={hintId}
        list={composerList(conversation, listId)}
        onCaret={conversation.caret.follow}
        onChange={conversation.setDraft}
        onKeyDown={listKeys(conversation.press)}
        placeholder={conversation.placeholder}
        tools={<ComposerTools conversation={conversation} />}
        value={conversation.draft}
      />
    </section>
  );
}
