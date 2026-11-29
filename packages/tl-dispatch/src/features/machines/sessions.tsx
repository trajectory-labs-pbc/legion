import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import type { ReactNode } from "react";

import type { AgentRowFacts } from "@/data/agents";
import { StateMark } from "@/parts/agent-state";
import { AgentLink } from "@/parts/refs";

/** A machine's sessions as the Agents page draws them: each one's state, its name, what it works
 *  on (from 768 px) and when it last acted, each row opening its conversation (LR2). */
export function MachineSessions({
  sessions,
  now,
}: {
  sessions: readonly AgentRowFacts[];
  now: Date;
}): ReactNode {
  return (
    <ListView
      aria-label="Sessions"
      groups={[
        {
          key: "sessions",
          rows: sessions.map((agent) => ({
            key: agent.sessionId,
            node: (
              <ListRow
                data-record-id={agent.sessionId}
                end={
                  <>
                    <Text className="max-w-64 truncate max-md:hidden" size="caption" tone="muted">
                      {agent.workingOn}
                    </Text>
                    <Time now={now} value={agent.lastActivity} />
                  </>
                }
                leading={<StateMark agent={agent} />}
                render={<AgentLink sessionId={agent.sessionId} />}
                title={agent.name}
              />
            ),
          })),
        },
      ]}
    />
  );
}
