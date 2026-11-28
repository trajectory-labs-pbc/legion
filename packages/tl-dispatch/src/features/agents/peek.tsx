import { Pane } from "@legion/ui/blocks/pane";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { cn } from "@legion/ui/lib/utils";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type AgentRowFacts, useAgentPeek } from "@/data/agents";
import { Message } from "@/parts/conversation";
import { Markdown } from "@/parts/markdown";
import { PEEK_PLACE } from "@/parts/record-list";
import { AgentLink, RecordKey, recordHref } from "@/parts/refs";

/**
 * A peek at one agent over the list (IV3): what it works on and its last messages with the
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
    <Pane
      aria-label={`Peek: ${agent.name}`}
      className={cn(PEEK_PLACE, panelMotion)}
      close={
        <Button aria-label="Close peek" onClick={onClose} size="icon-sm" variant="ghost">
          <XIcon aria-hidden />
        </Button>
      }
      context="Agent"
      data-testid="agent-peek"
      foot={
        <>
          <span className="mr-auto min-w-0 flex-1">
            <RecordKey
              href={recordHref.agent(agent.sessionId)}
              id={agent.sessionId}
              reference={{ kind: "agent-session", session: agent.sessionId }}
            />
          </span>
          <Button render={<AgentLink sessionId={agent.sessionId} />} size="sm" variant="outline">
            Open conversation
          </Button>
        </>
      }
      title={agent.name}
    >
      <Text tone="muted">{agent.workingOn}</Text>
      {body}
    </Pane>
  );
}
