import { Text } from "@legion/ui/components/text";
import { cn } from "cn";
import type { ReactNode } from "react";

/**
 * One turn of a conversation. The agent's turn is full-width text under a small line with its
 * name, time and `byline`, framed as a card when it is a `card`; the reader's is a quiet bubble
 * at the right, with its state and time under it, and its name at its head when it is `named`;
 * someone else's is a framed card at the left, its author's name and `byline` at its head.
 */
export function Message({
  id,
  from,
  name,
  time,
  byline,
  card = false,
  named = false,
  state,
  children,
}: {
  /** The turn's key, which the conversation's scroller finds the reader's place by. */
  id?: string;
  from: "agent" | "person" | "other";
  name: string;
  /** The turn's time, drawn small beside the name. */
  time?: ReactNode;
  /** What else the turn's line says of it: the model that wrote it, that it is writing, the issue
   *  it was sent on, that it was edited. */
  byline?: ReactNode;
  /** Frames the agent's turn, for a reply it sent another way than its stream. */
  card?: boolean;
  /** Draws the reader's name at the head of their bubble, as on a message not yet made. */
  named?: boolean;
  /** A person's turn that has not reached the agent yet: queued, sending, not sent. */
  state?: ReactNode;
  /** The turn's parts: text, tool calls, a question. */
  children: ReactNode;
}): ReactNode {
  if (from === "agent") {
    return (
      <article
        aria-label={name}
        className="flex min-w-0 flex-col gap-2"
        data-from="agent"
        data-message-id={id}
      >
        <header className="flex min-w-0 items-center gap-2">
          <Text className="shrink-0" size="caption" weight="medium">
            {name}
          </Text>
          {time}
          {byline}
        </header>
        <div
          className={cn(
            "flex min-w-0 flex-col gap-2",
            card && "rounded-md border border-border p-3"
          )}
        >
          {children}
        </div>
      </article>
    );
  }
  if (from === "other") {
    return (
      <article
        aria-label={name}
        className="flex min-w-0 flex-col items-start gap-1"
        data-from="other"
        data-message-id={id}
      >
        <div className="flex max-w-[85%] min-w-0 flex-col gap-2 rounded-md border border-border p-3">
          <header className="flex min-w-0 items-center gap-2">
            <Text className="shrink-0" size="caption" weight="medium">
              {name}
            </Text>
            {byline}
          </header>
          {children}
        </div>
        <footer className="flex items-center gap-2">
          {state}
          {time}
        </footer>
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
      <div className="flex max-w-[85%] min-w-0 flex-col gap-2 rounded-md bg-muted p-3">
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
