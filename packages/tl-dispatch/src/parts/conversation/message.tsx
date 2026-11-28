import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

/**
 * One turn of a conversation. The agent's turn is full-width text under a small line with its
 * name and time; the person's is a quiet bubble at the right, with its state and time under it.
 */
export function Message({
  from,
  name,
  time,
  state,
  children,
}: {
  from: "agent" | "person";
  name: string;
  /** The turn's time, drawn small beside the name. */
  time?: ReactNode;
  /** A person's turn that has not reached the agent yet: queued, sending, not sent. */
  state?: ReactNode;
  /** The turn's parts: text, tool calls, a question. */
  children: ReactNode;
}): ReactNode {
  if (from === "agent") {
    return (
      <article aria-label={name} className="flex min-w-0 flex-col gap-2" data-from="agent">
        <header className="flex items-center gap-2">
          <Text size="caption" weight="medium">
            {name}
          </Text>
          {time}
        </header>
        <div className="flex min-w-0 flex-col gap-2">{children}</div>
      </article>
    );
  }
  return (
    <article aria-label={name} className="flex min-w-0 flex-col items-end gap-1" data-from="person">
      <div className="flex max-w-[85%] min-w-0 flex-col gap-2 rounded-xl bg-muted px-3.5 py-2.5">
        {children}
      </div>
      <footer className="flex items-center gap-2">
        {state}
        {time}
      </footer>
    </article>
  );
}
