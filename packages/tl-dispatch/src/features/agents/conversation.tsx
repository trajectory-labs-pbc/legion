import { DrawBoundary } from "@legion/ui/blocks/draw-boundary";
import { RecordHeader } from "@legion/ui/blocks/record-header";
import { EmptyState } from "@legion/ui/blocks/states";
import { Alert, AlertTitle } from "@legion/ui/components/alert";
import { Button } from "@legion/ui/components/button";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { Trace } from "@legion/ui/components/trace";
import { TruncatedText } from "@legion/ui/components/truncated-text";
import { cn } from "cn";
import { MessagesSquareIcon, PinIcon } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { LabelTooltip } from "@/commands/hotkey-tooltip";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  type ListRead,
  POST_MARK_WORDS,
  type Turn,
  type TurnPart,
  type TurnState,
  useAgentConversation,
  useAgentPin,
  useTranscriptFollow,
} from "@/data/agent-conversation";
import {
  AGENT_LIST_REFILLING,
  NOTHING_YET_DESCRIPTION,
  NOTHING_YET_TITLE,
  PRESENCE,
  type Presence,
  type PresenceView,
  RUN_STATE_LABEL,
  type RunState,
} from "@/data/agent-presence";
import { heldSendLine } from "@/data/held-send";
import { useIssue } from "@/data/issues";
import { listKeys } from "@/data/list-keys";
import { ReadFailure } from "@/data/read-failure";
import {
  Composer,
  Context,
  CopyTurn,
  Message,
  MessageList,
  PendingSendLine,
  Reasoning,
  Tool,
  TurnMarkdown,
  TurnsSkeleton,
} from "@/parts/conversation";
import { ActorFace, AgentBreadcrumb, IssueRef, RecordCopies } from "@/parts/refs";
import { ForkView } from "@/upstream/mark";
import { ErrorBoundary, useDocumentTitle, useFootInset } from "@/upstream/shell";

import {
  ComposerLines,
  ComposerSettings,
  ComposerStatus,
  ComposerTools,
  composerList,
} from "./composer-tools";

const STATE_WORDS: Record<TurnState, string> = {
  queued: "Queued",
  sending: "Sending",
  late: "Still sending",
  "not-sent": "Not sent",
};

const useConversationActions = defineActions(
  appCatalog,
  "conversation",
  ({ send, canSend, jumpToEnd, atEnd }: ConversationCommandProps) => ({
    send: { run: send, enabled: canSend },
    "jump-to-latest": { run: jumpToEnd, enabled: !atEnd },
  })
);

interface ConversationCommandProps {
  send: () => void;
  canSend: boolean;
  /** Back to the newest turn, which the reader can do only while scrolled up. */
  jumpToEnd: () => void;
  atEnd: boolean;
}

/** The conversation's commands, registered only by the view in front. */
function ConversationCommands(props: ConversationCommandProps): null {
  useRegisterCommands(appCatalog, "conversation", useConversationActions(props));
  return null;
}

type Step = Exclude<TurnPart, { kind: "text" }>;

/** A turn's parts in runs: each text alone, and each run of steps (reasoning, tool calls) as one
 *  trace, so every step in a turn has one shape. */
function partRuns(parts: readonly TurnPart[]) {
  const runs: ({ key: string; text: string } | { key: string; steps: Step[] })[] = [];
  for (const part of parts) {
    const last = runs.at(-1);
    if (part.kind === "text") runs.push({ key: part.key, text: part.text });
    else if (last !== undefined && "steps" in last) last.steps.push(part);
    else runs.push({ key: part.key, steps: [part] });
  }
  return runs;
}

function StepView({ step }: { step: Step }): ReactNode {
  if (step.kind === "reasoning") return <Reasoning text={step.text} thinking={step.thinking} />;
  return (
    <Tool
      input={step.input}
      name={step.name}
      output={step.output}
      state={step.state}
      summary={step.summary}
    />
  );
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

/** The issue a turn was sent on, as a quiet chip: its status glyph, its key and its title, from
 *  the issue's own read, which upstream's events keep fresh. Until it answers, the key alone. */
function TurnIssue({ issueKey }: { issueKey: string }): ReactNode {
  const read = useIssue(issueKey);
  const issue = read.state === "ready" ? read.data : undefined;
  return (
    <IssueRef
      className="border border-border first:ml-0"
      issueKey={issueKey}
      status={issue?.status}
      title={issue?.title}
      variant="chip"
    />
  );
}

/** Whether the turn's line has anything to say beside its author and time: the agent's own turn
 *  draws no line without it. */
function saysMore(turn: Turn): boolean {
  return (
    turn.viaDispatch === true ||
    turn.issue !== undefined ||
    turn.edited === true ||
    turn.model !== undefined ||
    turn.writing === true
  );
}

/** The turn's line about itself: the model that wrote it, cut to the line and whole in a tooltip
 *  (LV-24), "writing…" while it writes (LV-25), that the session replied through Dispatch
 *  (LV-19), the issue someone else sent it on (LV-18), and that it was edited (LV-23). */
function Byline({ turn }: { turn: Turn }): ReactNode {
  return (
    <>
      {turn.viaDispatch === true ? (
        <Text className="shrink-0" data-testid="agent-dispatch-reply" size="caption" tone="muted">
          via Dispatch
        </Text>
      ) : null}
      {turn.issue === undefined ? null : (
        <Text className="min-w-0" size="caption">
          <TurnIssue issueKey={turn.issue} />
        </Text>
      )}
      {turn.edited === true ? (
        <Text className="shrink-0" size="caption" tone="muted">
          {POST_MARK_WORDS.edited}
        </Text>
      ) : null}
      {turn.model === undefined ? null : (
        <Text className="min-w-0" data-testid="agent-message-model" size="caption" tone="muted">
          <TruncatedText text={turn.model} />
        </Text>
      )}
      {turn.writing === true ? (
        <Text className="shrink-0" data-testid="agent-message-writing" size="caption" tone="muted">
          writing…
        </Text>
      ) : null}
    </>
  );
}

/** The line in place of a message its author deleted (LV-23): who deleted it, and when. */
function DeletedLine({
  deleted,
  now,
}: {
  deleted: NonNullable<Turn["deleted"]>;
  now: Date;
}): ReactNode {
  return (
    <Text data-testid="agent-message-deleted" size="body" tone="muted">
      {deleted.by === undefined
        ? POST_MARK_WORDS.deleted
        : `${POST_MARK_WORDS.deleted_by} ${deleted.by}`}{" "}
      · <Time now={now} value={deleted.at} />
    </Text>
  );
}

/** What Copy puts on the clipboard: the turn's text, without its reasoning or its tool calls. A
 *  turn still writing, deleted or with no text has nothing to copy yet. */
function copyText(turn: Turn): string | undefined {
  if (turn.writing === true || turn.deleted !== undefined) return undefined;
  const text = turn.parts
    .flatMap((part) => (part.kind === "text" ? [part.text] : []))
    .join("\n\n")
    .trim();
  return text === "" ? undefined : text;
}

function TurnView({ turn, now, sends }: { turn: Turn; now: Date; sends: Sends }): ReactNode {
  const text = turn.from === "person" ? undefined : copyText(turn);
  return (
    <Message
      actions={text === undefined ? undefined : <CopyTurn text={text} />}
      byline={saysMore(turn) ? <Byline turn={turn} /> : undefined}
      face={
        turn.from === "person" ? undefined : (
          <ActorFace
            kind={turn.from === "agent" ? "agent" : (turn.authorKind ?? "person")}
            name={turn.author}
          />
        )
      }
      from={turn.from}
      id={turn.key}
      name={turn.author}
      named={turn.held !== undefined}
      state={
        turn.held !== undefined ? (
          <HeldSendState held={turn.held} sends={sends} />
        ) : turn.state === undefined ? undefined : (
          <Text size="caption" tone={turn.state === "not-sent" ? "danger" : "muted"}>
            {STATE_WORDS[turn.state]}
          </Text>
        )
      }
      time={{ at: turn.at, now }}
    >
      {turn.deleted === undefined ? null : <DeletedLine deleted={turn.deleted} now={now} />}
      {partRuns(turn.parts).map((run) =>
        "text" in run ? (
          <TurnMarkdown key={run.key} surface="agent-turn-text" text={run.text} />
        ) : (
          <Trace key={run.key}>
            {run.steps.map((step) => (
              <StepView key={step.key} step={step} />
            ))}
          </Trace>
        )
      )}
    </Message>
  );
}

const DOT_TONE: Record<PresenceView["tone"], string> = {
  live: "bg-foreground",
  waiting: "bg-faint-foreground",
  failed: "bg-danger",
};

/** The view's connection to the session, as a small dot after the agent's name in the bar, its
 *  title in a tooltip (LV-4, LV-5). The dot is the foreground's when live and takes a colour only
 *  when the connection failed. The bar says no sentence: the line above the turns says why it is
 *  silent. */
function PresenceMark({ presence }: { presence: Presence }): ReactNode {
  const view = PRESENCE[presence];
  return (
    <LabelTooltip label={view.title}>
      <span className="flex size-5 shrink-0 items-center justify-center">
        <span
          aria-label={view.kind === "connection" ? `Connection: ${view.label}` : view.label}
          className={cn("size-2 rounded-full", DOT_TONE[view.tone])}
          data-testid="agent-presence"
          role="img"
        />
      </span>
    </LabelTooltip>
  );
}

/** When a session the list holds as having missed its heartbeats was last seen (LV-6). */
function LastSeen({ lastSeen, now }: { lastSeen: Date; now: Date }): ReactNode {
  return (
    <span data-testid="agent-unresponsive">
      Last seen <Time now={now} value={lastSeen} />.
    </span>
  );
}

/** The live session list's read, when it did not come back current (LV-7). */
function ListReadNote({ read }: { read: Exclude<ListRead, "current"> }): ReactNode {
  if (read === "refilling") {
    return (
      <Text data-testid="agent-list-refilling" role="status" tone="muted">
        {AGENT_LIST_REFILLING}
      </Text>
    );
  }
  if (read === "loading") {
    return (
      <Text data-testid="agent-list-loading" tone="muted">
        Loading the live session list…
      </Text>
    );
  }
  return (
    <Alert data-testid="agent-list-unreachable" size="compact" variant="danger">
      <AlertTitle>Could not check the live session list — Envoy listener unreachable.</AlertTitle>
    </Alert>
  );
}

/** The running states in the Agents list's glyphs: a pie while it runs, the cross when it missed
 *  its heartbeats, the dashed ring of a session not heard from, and a dot in it while unknown. */
const RUN_STATE_SHAPE: Record<RunState, StateShape> = {
  running: { kind: "pie", level: 2 },
  unresponsive: { kind: "cross" },
  "not-running": { kind: "dashed" },
  unknown: { kind: "dashed-dot" },
};

/** Whether the agent runs, beside its name: a glyph that names its state (LV-2). */
function RunStateMark({ state }: { state: RunState }): ReactNode {
  return (
    <StateGlyph
      data-run-state={state}
      label={RUN_STATE_LABEL[state]}
      shape={RUN_STATE_SHAPE[state]}
    />
  );
}

/** In the place of a turn this build cannot draw, an entry of the log as each turn is: the log
 *  reads out what joins it, so the line takes no alert role of its own. */
function TurnNotDrawn(): ReactNode {
  return (
    <Alert role="article" size="compact" variant="danger">
      <AlertTitle>This turn could not be drawn.</AlertTitle>
    </Alert>
  );
}

/** The pin on the agent: pressed, it lists the agent in the rail; pressed again, it takes it out. */
function AgentPin({ sessionId, name }: { sessionId: string; name: string }): ReactNode {
  const { pinned, toggle } = useAgentPin(sessionId);
  return (
    <LabelTooltip label={pinned ? "Unpin agent" : "Pin agent"}>
      <Button
        aria-label={`${pinned ? "Unpin" : "Pin"} ${name}`}
        aria-pressed={pinned}
        onClick={toggle}
        size="icon-sm"
        variant="ghost"
      >
        <PinIcon aria-hidden className={pinned ? "fill-current" : undefined} />
      </Button>
    </LabelTooltip>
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
  // Only the view in front names the tab: one left behind keeps its place, not the tab.
  useDocumentTitle(`${conversation.agentName} · Dispatch`, front);
  const listId = useId();
  const hintId = useId();
  const follow = useTranscriptFollow({
    sessionId,
    front,
    turns: conversation.turns,
    ownSendCount: conversation.ownSendCount,
    replayCount: conversation.replayCount,
  });
  // Floating notices keep clear of the message box, and of the jump while it shows (LV-71). Only
  // the view in front: one behind it is laid over the page, invisible.
  const composerRef = useRef<HTMLDivElement>(null);
  useFootInset(composerRef, front, "page");
  const jumpRef = useRef<HTMLSpanElement>(null);
  useFootInset(jumpRef, front && !follow.atEnd, "page");
  const now = new Date();
  const loading =
    conversation.turns.length === 0 &&
    conversation.status === "connecting" &&
    conversation.silence === undefined;
  // The empty slot says why it is empty (LV-12), in the middle of the scroller (ES1).
  const empty = conversation.turns.length === 0 && !loading;
  const lastSeen =
    conversation.unresponsive?.lastSeen === undefined ? null : (
      <LastSeen lastSeen={conversation.unresponsive.lastSeen} now={now} />
    );
  // Lines about the conversation as a whole, above the turns, each said once: the session list's
  // read, a read that failed, a stream refused, and the session's silence above the turns it still
  // shows, with when it was last seen (LV-6, LV-7, LV-9, LV-10, LV-13). The bar keeps the
  // connection's mark only.
  const lines = [
    conversation.listRead === "current" ? null : (
      <ListReadNote key="list-read" read={conversation.listRead} />
    ),
    conversation.storedFault === undefined ? null : (
      <ReadFailure
        fault={conversation.storedFault}
        key="stored"
        noun="your messages with this session"
      />
    ),
    conversation.status === "unavailable" ? (
      <Alert data-testid="agent-stream-unavailable" key="stream" size="compact" variant="danger">
        <AlertTitle>This Dispatch cannot reach the session's conversation.</AlertTitle>
      </Alert>
    ) : null,
    // A quiet footnote, as upstream's muted line is; a status, so a screen reader hears it come.
    conversation.silence !== undefined && conversation.turns.length > 0 ? (
      <Text data-testid="agent-silence" key="silence" role="status" size="caption" tone="muted">
        <span data-testid="agent-silence-line">{conversation.silence.notice}</span>
        {lastSeen === null ? null : <> {lastSeen}</>}
      </Text>
    ) : null,
  ].filter((line) => line !== null);
  return (
    <section className="flex min-h-0 flex-1 flex-col" data-testid="fork-agent-conversation">
      {/* The page's heading for a screen reader; the bar shows the name. */}
      <h1 className="sr-only">{conversation.agentName}</h1>
      {front ? (
        <ConversationCommands
          atEnd={follow.atEnd}
          canSend={conversation.canSend}
          jumpToEnd={follow.jumpToEnd}
          send={conversation.send}
        />
      ) : null}
      <MessageList
        busy={conversation.turns.some((turn) => turn.writing === true)}
        empty={empty}
        follow={follow}
        header={
          <RecordHeader
            breadcrumb={
              <AgentBreadcrumb
                name={conversation.agentName}
                presence={
                  conversation.presence === undefined ? null : (
                    <PresenceMark presence={conversation.presence} />
                  )
                }
                state={<RunStateMark state={conversation.runState} />}
              />
            }
            end={
              <>
                {conversation.context === undefined ? null : <Context {...conversation.context} />}
                <AgentPin name={conversation.agentName} sessionId={sessionId} />
                {front ? <RecordCopies id={sessionId} title={conversation.agentName} /> : null}
              </>
            }
          />
        }
        jumpRef={jumpRef}
        label={`Conversation with ${conversation.agentName}`}
        notice={lines.length === 0 ? undefined : lines}
        viewportRef={follow.viewportRef}
      >
        {/* A turn this build cannot draw costs that turn only (LV-76). Upstream's boundary stays
            outside as the last net, so even then the header and the message box stay. */}
        <ErrorBoundary region="this conversation" resetKey={sessionId}>
          <ForkView>
            {loading ? (
              <TurnsSkeleton label={`Loading the conversation with ${conversation.agentName}`} />
            ) : empty ? (
              // The empty slot says why it is empty (LV-12): the session's silence, or nothing yet.
              <EmptyState
                description={
                  <>
                    <span data-testid="agent-thread-empty">
                      {conversation.silence?.empty ?? NOTHING_YET_DESCRIPTION}
                    </span>
                    {lastSeen === null ? null : <> {lastSeen}</>}
                  </>
                }
                icon={<MessagesSquareIcon />}
                title={NOTHING_YET_TITLE}
              />
            ) : (
              conversation.turns.map((turn) => (
                <DrawBoundary fallback={<TurnNotDrawn />} key={turn.key} resetKey={turn}>
                  <TurnView now={now} sends={conversation.sends} turn={turn} />
                </DrawBoundary>
              ))
            )}
          </ForkView>
        </ErrorBoundary>
      </MessageList>
      <div data-testid="conversation-composer" ref={composerRef}>
        <Composer
          below={
            <ComposerLines
              hint={{ id: hintId, text: conversation.hint }}
              place={conversation.place}
              settings={<ComposerSettings conversation={conversation} />}
            />
          }
          label={`Message ${conversation.agentName}`}
          notice={
            <>
              {conversation.noDelivery === undefined ? null : (
                <Alert size="compact">
                  <AlertTitle>{conversation.noDelivery}</AlertTitle>
                </Alert>
              )}
              {conversation.settings.refusal === undefined ? null : (
                <Alert size="compact" variant="danger">
                  <AlertTitle>{conversation.settings.refusal}</AlertTitle>
                </Alert>
              )}
              <ComposerStatus
                notice={conversation.settings.notice}
                status={conversation.settings.status}
              />
            </>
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
      </div>
    </section>
  );
}
