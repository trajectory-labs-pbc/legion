import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type AgentRowFacts, useAgentPeek } from "@/data/agents";
import { Message } from "@/parts/conversation";
import { Markdown } from "@/parts/markdown";
import { AgentLink, RecordKey, recordHref } from "@/parts/refs";

/**
 * A peek at one agent beside the list (IV3): what it works on and its last messages with the
 * reader, with the way into its conversation. The list keeps its keys while it shows.
 */
export function AgentPeek({ agent, onClose }: { agent: AgentRowFacts; onClose: () => void }) {
  const messages = useAgentPeek(agent.sessionId, agent.name);
  const now = new Date();
  let body: ReactNode;
  if (messages === undefined) {
    body = (
      <Text size="caption" tone="muted">
        Loading messages…
      </Text>
    );
  } else if (messages.length === 0) {
    body = (
      <Text size="caption" tone="muted">
        No messages between you and this agent yet.
      </Text>
    );
  } else {
    body = messages.map((message) => (
      <Message
        from={message.from}
        key={message.key}
        name={message.author}
        time={<Time now={now} value={message.at} />}
      >
        <Markdown markdown={message.text} />
      </Message>
    ));
  }
  return (
    <aside
      aria-label={`Peek: ${agent.name}`}
      className="absolute inset-0 z-10 flex min-h-0 flex-col bg-card md:static md:w-96 md:shrink-0 md:border-l md:border-border"
      data-testid="agent-peek"
    >
      <header className="flex items-start gap-2 border-b border-border px-6 py-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Heading className="truncate" size="section">
            {agent.name}
          </Heading>
          <Text className="truncate" size="caption" tone="muted">
            {agent.workingOn}
          </Text>
        </div>
        <Button aria-label="Close peek" onClick={onClose} size="icon-sm" variant="ghost">
          <XIcon aria-hidden />
        </Button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-6 py-6">{body}</div>
      <footer className="flex items-center gap-4 border-t border-border px-6 py-3">
        <AgentLink className="shrink-0" sessionId={agent.sessionId}>
          <Text size="caption" weight="medium">
            Open conversation
          </Text>
        </AgentLink>
        <span className="min-w-0 flex-1">
          <RecordKey
            href={recordHref.agent(agent.sessionId)}
            id={agent.sessionId}
            reference={{ kind: "agent-session", session: agent.sessionId }}
          />
        </span>
      </footer>
    </aside>
  );
}
