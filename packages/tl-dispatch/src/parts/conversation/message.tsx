import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

/**
 * One turn of a conversation. The agent's turn and someone else's are text on the panel, with no
 * box, under one line: the author's face and name, then the time, the `byline` and the `state`.
 * Only the reader's own turn is a quiet bubble, at the right, with its state and time under it,
 * and its name at its head when it is `named`.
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
  children,
}: {
  /** The turn's key, which the conversation's scroller finds the reader's place by. */
  id?: string;
  from: "agent" | "person" | "other";
  name: string;
  /** The author's 16 px face before the name, on a turn that is not the reader's. */
  face?: ReactNode;
  /** The turn's time, drawn small beside the name. */
  time?: ReactNode;
  /** What else the turn's line says of it: the model that wrote it, that it is writing, the issue
   *  it was sent on, that it was edited. */
  byline?: ReactNode;
  /** Draws the reader's name at the head of their bubble, as on a message not yet made. */
  named?: boolean;
  /** A person's turn that has not reached the agent yet: queued, sending, not sent. */
  state?: ReactNode;
  /** The turn's parts: text, tool calls, a question. */
  children: ReactNode;
}): ReactNode {
  if (from !== "person") {
    return (
      <article
        aria-label={name}
        className="flex min-w-0 flex-col gap-2"
        data-from={from}
        data-message-id={id}
      >
        <header className="flex min-w-0 items-center gap-2">
          {face}
          <Text className="shrink-0" size="caption" weight="medium">
            {name}
          </Text>
          {time}
          {byline}
          {state}
        </header>
        <div className="flex min-w-0 flex-col gap-2">{children}</div>
      </article>
    );
  }
  return (
    <article
      aria-label={name}
      className="flex min-w-0 flex-col items-end gap-1"
      data-from="person"
      data-message-id={id}
    >
      <div className="flex max-w-5/6 min-w-0 flex-col gap-2 rounded-md bg-muted p-3">
        {named ? (
          <Text size="caption" tone="muted" weight="medium">
            {name}
          </Text>
        ) : null}
        {children}
      </div>
      <footer className="flex items-center gap-2">
        {state}
        {time}
      </footer>
    </article>
  );
}
