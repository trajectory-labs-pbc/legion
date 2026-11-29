import { PropertiesPanel, Property } from "@legion/ui/blocks/properties-panel";
import { Text } from "@legion/ui/components/text";
import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { useAgentPeekTurns } from "@/data/agent-conversation";
import type { AgentRowFacts } from "@/data/agents";
import { Message, TurnMarkdown } from "@/parts/conversation";
import { ReadView } from "@/parts/read-view";
import { Peek } from "@/parts/record-list";
import { ActorFace, RecordCopies } from "@/parts/refs";

/** The conversation's last turns as a small chat, oldest first: the agent's text on the pane and
 *  the reader's in a bubble, the chat's own parts at 14 px, compact as a chat's turns are (TY9). */
function PeekTurns({ agent }: { agent: AgentRowFacts }): ReactNode {
  const read = useAgentPeekTurns(agent.sessionId, agent.name);
  const now = new Date();
  return (
    <ReadView
      empty={
        <Text render={<p />} tone="muted">
          No messages between you and this agent yet.
        </Text>
      }
      isEmpty={(turns) => turns.length === 0}
      kind="pane"
      noun="the messages"
      read={read}
    >
      {(turns) => (
        <div
          className={cn(textVariants({ size: "body" }), "flex flex-col gap-4")}
          data-slot="peek-turns"
        >
          {turns.map((turn) => (
            <Message
              face={
                turn.from === "person" ? undefined : (
                  <ActorFace
                    kind={turn.from === "agent" ? "agent" : (turn.authorKind ?? "person")}
                    name={turn.author}
                  />
                )
              }
              from={turn.from}
              key={turn.key}
              name={turn.author}
              time={{ at: turn.at, now }}
            >
              {turn.parts.map((part) =>
                part.kind === "text" ? (
                  <TurnMarkdown key={part.key} surface="agent-turn-text" text={part.text} />
                ) : null
              )}
            </Message>
          ))}
        </div>
      )}
    </ReadView>
  );
}

/**
 * A peek at one agent over the list (IV3): its role and its directory, and its last turns at the
 * body's foot, with the way into its conversation. Its bar holds upstream's copies of a session, its ID and its title
 * (RF4). The list keeps its keys while it shows.
 */
export function AgentPeek({ agent }: { agent: AgentRowFacts }) {
  return (
    <Peek
      context="Agent"
      copies={<RecordCopies id={agent.sessionId} title={agent.name} />}
      label={`Peek: ${agent.name}`}
      open={{ label: "Open conversation" }}
      testId="agent-peek"
      textAtFoot
      properties={
        <PropertiesPanel stacked>
          <Property label="Role">{agent.role === "" ? null : agent.role}</Property>
          <Property label="Directory">
            <span className="font-mono">{agent.dir}</span>
          </Property>
        </PropertiesPanel>
      }
      title={agent.name}
    >
      <PeekTurns agent={agent} />
    </Peek>
  );
}
