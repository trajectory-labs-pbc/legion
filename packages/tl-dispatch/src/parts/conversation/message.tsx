import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { formatInstant, isInstant } from "@legion/ui/lib/format";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { LabelTooltip } from "@/commands/hotkey-tooltip";

/** A turn's text and the reader's bubble are the column's body size, 14 px (TY9); its lines
 *  about a turn are captions. */
const BODY = textVariants({ size: "body" });

/**
 * One turn of a conversation. The agent's turn and someone else's are text on the panel, with no
 * box; under the text, its `actions` show while the pointer or the focus is on the turn. Someone
 * else's turn is under one line: the author's face and name, then the time, the `byline` and the
 * `state`. The agent the page belongs to needs no face or name: its turn has a muted line only
 * when the `byline` or the `state` says something, with the time in that line's tooltip. Only
 * the reader's own turn is a quiet bubble, at the right, with its state under it, its time in a
 * tooltip over it, and its name at its head when it is `named`.
 */
export function Message({
  id,
  from,
  name,
  face,
  time,
  byline,
  named = false,
  state,
  actions,
  children,
}: {
  /** The turn's key, which the conversation's scroller finds the reader's place by. */
  id?: string;
  from: "agent" | "person" | "other";
  name: string;
  /** The author's 16 px face before the name, on a turn that is not the reader's. */
  face?: ReactNode;
  /** When the turn was written, and the instant its age is counted to. */
  time?: { at: Date; now: Date };
  /** What else the turn's line says of it: the model that wrote it, that it is writing, the issue
   *  it was sent on, that it was edited. */
  byline?: ReactNode;
  /** Draws the reader's name at the head of their bubble, as on a message not yet made. */
  named?: boolean;
  /** A person's turn that has not reached the agent yet: queued, sending, not sent. */
  state?: ReactNode;
  /** What a reader can do with a turn that is not theirs, such as copy it. */
  actions?: ReactNode;
  /** The turn's parts: text, tool calls, a question. */
  children: ReactNode;
}): ReactNode {
  const timeTip = time === undefined || !isInstant(time.at) ? undefined : formatInstant(time.at);
  if (from === "agent") {
    const said = (byline ?? null) !== null || (state ?? null) !== null;
    const line = said ? (
      <header className="flex min-w-0 items-center gap-2">
        {byline}
        {state}
      </header>
    ) : null;
    return (
      <Turn actions={actions} from={from} id={id} name={name}>
        {line === null || timeTip === undefined ? (
          line
        ) : (
          <LabelTooltip label={timeTip}>{line}</LabelTooltip>
        )}
        {/* The time is a tooltip on a pointer, or nowhere when no line shows; a screen reader
            reads it here. */}
        {time === undefined ? null : <Time className="sr-only" now={time.now} value={time.at} />}
        {children}
      </Turn>
    );
  }
  if (from === "other") {
    return (
      <Turn actions={actions} from={from} id={id} name={name}>
        <header className="flex min-w-0 items-center gap-2">
          {face}
          <Text className="shrink-0" size="caption" weight="medium">
            {name}
          </Text>
          {time === undefined ? null : <Time now={time.now} value={time.at} />}
          {byline}
          {state}
        </header>
        {children}
      </Turn>
    );
  }
  const bubble = (
    <div
      className={cn("flex max-w-5/6 min-w-0 flex-col gap-2 rounded-xl bg-muted px-4 py-2", BODY)}
    >
      {named ? (
        <Text size="caption" tone="muted" weight="medium">
          {name}
        </Text>
      ) : null}
      {children}
      {/* The time is the tooltip's on a pointer; a screen reader reads it here. */}
      {time === undefined ? null : <Time className="sr-only" now={time.now} value={time.at} />}
    </div>
  );
  return (
    <article
      aria-label={name}
      className="flex min-w-0 flex-col items-end gap-1"
      data-from="person"
      data-message-id={id}
    >
      {timeTip === undefined ? bubble : <LabelTooltip label={timeTip}>{bubble}</LabelTooltip>}
      {state === undefined ? null : <footer className="flex items-center gap-2">{state}</footer>}
    </article>
  );
}

/** An unboxed turn: its line, if any, then its text in the body size, and the row of `actions`
 *  in the gap under it. */
function Turn({
  id,
  from,
  name,
  actions,
  children,
}: {
  id?: string;
  from: "agent" | "other";
  name: string;
  actions?: ReactNode;
  children: [line: ReactNode, ...rest: ReactNode[]];
}): ReactNode {
  const [line, ...rest] = children;
  return (
    <article
      aria-label={name}
      className="group/turn relative flex min-w-0 flex-col gap-2"
      data-from={from}
      data-message-id={id}
    >
      {line}
      <div className={cn("flex min-w-0 flex-col gap-2", BODY)}>{rest}</div>
      {actions === undefined ? null : (
        // In the gap under the turn, so it takes no room. Hidden and unclickable until the turn
        // has the pointer or the focus, which still reaches it; always there on a touch screen.
        <div
          className="pointer-events-none absolute top-full -left-1.5 flex items-center gap-1 opacity-0 group-focus-within/turn:pointer-events-auto group-focus-within/turn:opacity-100 group-hover/turn:pointer-events-auto group-hover/turn:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
          data-slot="turn-actions"
        >
          {actions}
        </div>
      )}
    </article>
  );
}
