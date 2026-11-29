import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { BotIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type AgentRowFacts, useAgentsList } from "@/data/agents";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { routes } from "@/navigation/routes";
import { GroupGlyph, StateMark } from "@/parts/agent-state";
import { useFoldGroups } from "@/parts/fold-group";
import { NeedsYouMark } from "@/parts/needs-you";
import { ReadView } from "@/parts/read-view";
import { useRecordList } from "@/parts/record-list";
import { AgentLink } from "@/parts/refs";
import { ViewHeader } from "@/parts/view-header";
import { AgentPeek } from "./peek";

/** One agent's row: its state, its name, then what it works on (from 768 px) and when it last
 *  acted (LR2). */
function AgentRow({
  agent,
  now,
  highlighted,
  current,
  onHighlight,
}: {
  agent: AgentRowFacts;
  now: Date;
  highlighted: boolean;
  current: boolean;
  onHighlight: (sessionId: string) => void;
}): ReactNode {
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={agent.sessionId}
      end={
        <>
          <Text className="max-w-64 truncate max-md:hidden" size="caption" tone="muted">
            {agent.workingOn}
          </Text>
          <Time now={now} value={agent.lastActivity} />
        </>
      }
      highlighted={highlighted}
      leading={<StateMark agent={agent} />}
      onPointerMove={() => onHighlight(agent.sessionId)}
      render={<AgentLink sessionId={agent.sessionId} />}
      title={agent.name}
    />
  );
}

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. It walks and opens as every list does (LR3, LR4):
 * `j` and `k` move the highlight, Enter and `o` open the conversation, the peek shows beside the
 * list in `?item=`, and Escape closes it.
 */
export function AgentsListPage(): ReactNode {
  const list = useAgentsList();
  const navigate = usePageNavigate();
  const { item } = usePageSearch(routes.agents.list);
  const groups = list.state === "ready" ? list.data : [];
  const rows = groups.flatMap((group) => group.rows);
  const peekedRow = rows.find((row) => row.sessionId === item);
  // The agents in upstream's groups, each under its header, which folds it; the folds are kept.
  const folds = useFoldGroups(
    "agents.state",
    groups.map((group) => ({
      key: group.group,
      count: group.rows.length,
      // The state its rows share, as a row draws it (LR7): Needs you's rows each carry a count,
      // so its band carries their sum.
      glyph:
        group.group === "needs-you" ? (
          <NeedsYouMark
            count={group.rows.reduce((sum, row) => sum + row.needsYou, 0)}
            size="slot"
          />
        ) : (
          <GroupGlyph group={group.group} />
        ),
      title: group.label,
      rows: group.rows,
    })),
    (agent) => agent.sessionId,
    item
  );
  const peeked = peekedRow?.sessionId;
  const { highlighted, highlight } = useRecordList({
    ids: folds.walk.map((agent) => agent.sessionId),
    peeked,
    onOpen: (sessionId) => navigate(routes.agents.live, { params: { sessionId } }),
    onPeek: (sessionId) =>
      navigate(routes.agents.list, {
        search: sessionId === undefined ? {} : { item: sessionId },
        replace: true,
      }),
  });

  const now = new Date();
  const body = (
    <ReadView
      empty={
        <EmptyState
          description="An agent shows here once its session is running."
          icon={<BotIcon />}
          title="No live agents"
        />
      }
      isEmpty={() => rows.length === 0}
      grouped
      noun="the agents"
      read={list}
    >
      {() => (
        <ListView
          aria-label="Agents"
          groups={folds.draw((agent) => (
            <AgentRow
              agent={agent}
              current={agent.sessionId === peeked}
              highlighted={agent.sessionId === highlighted}
              now={now}
              onHighlight={highlight}
            />
          ))}
        />
      )}
    </ReadView>
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader count={list.state === "ready" ? rows.length : undefined} title="Agents" />
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>
        {peekedRow === undefined ? null : <AgentPeek agent={peekedRow} />}
      </div>
    </section>
  );
}
