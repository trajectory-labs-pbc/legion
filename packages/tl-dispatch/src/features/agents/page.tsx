import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { BotIcon } from "lucide-react";
import type { ReactNode } from "react";

import {
  type AgentFilterField,
  type AgentFilters,
  agentFilterSearch,
  agentFiltersOf,
  filtering,
  useAgentFilters,
} from "@/data/agent-filters";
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
import { AgentsFilterMenu } from "./filter-menu";
import { AgentPeek } from "./peek";
import { AgentsSearchBox } from "./search-box";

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

/** The fields a chip names, in the order the chips show. */
const CHIP_FIELDS: readonly {
  field: AgentFilterField;
  name: string;
  of: (filters: AgentFilters) => readonly string[];
  without: (filters: AgentFilters) => AgentFilters;
}[] = [
  {
    field: "group",
    name: "Group",
    of: (filters) => filters.groups,
    without: (filters) => ({ ...filters, groups: [] }),
  },
  {
    field: "machine",
    name: "Machine",
    of: (filters) => filters.machines,
    without: (filters) => ({ ...filters, machines: [] }),
  },
  {
    field: "role",
    name: "Role",
    of: (filters) => filters.roles,
    without: (filters) => ({ ...filters, roles: [] }),
  },
];

const NO_FILTERS: AgentFilters = { groups: [], machines: [], roles: [], search: "" };

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. It walks and opens as every list does (LR3, LR4):
 * `j` and `k` move the highlight, Enter and `o` open the conversation, the peek shows beside the
 * list in `?item=`, and Escape closes it. Upstream's filters narrow it from the address: the
 * groups, machines and roles picked (`?group=`, `?machine=`, `?role=`) and the words searched
 * (`?q=`, the header's search box). A machine's page and a `dispatch://role/` reference link here
 * with one picked. Each
 * picked field is a chip under the header (LR9) that its × removes, and Escape with no peek open
 * removes them all. The header's Filter menu (F) ticks and unticks machines.
 */
export function AgentsListPage(): ReactNode {
  const list = useAgentsList();
  const navigate = usePageNavigate();
  const { item, ...search } = usePageSearch(routes.agents.list);
  const filters = agentFiltersOf(search);
  const { shown: groups, options } = useAgentFilters(
    list.state === "ready" ? list.data : [],
    filters
  );
  // A change of the filters keeps the peek, and like upstream's it writes over the address.
  const filterBy = (next: AgentFilters) =>
    navigate(routes.agents.list, {
      search: { ...(item === undefined ? {} : { item }), ...agentFilterSearch(next) },
      replace: true,
    });
  const clearFilters = () => filterBy({ ...NO_FILTERS });
  const labelOf = (field: AgentFilterField, value: string) =>
    options[field].find((option) => option.value === value)?.label ?? value;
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
        search: {
          ...agentFilterSearch(filters),
          ...(sessionId === undefined ? {} : { item: sessionId }),
        },
        replace: true,
      }),
    clearFilters: filtering(filters) ? clearFilters : undefined,
  });

  const now = new Date();
  const body = (
    <ReadView
      empty={
        !filtering(filters) ? (
          <EmptyState
            description="An agent shows here once its session is running."
            icon={<BotIcon />}
            title="No live agents"
          />
        ) : (
          <EmptyState
            description="No live session matches every filter."
            icon={<BotIcon />}
            title="No agents match the filter"
          />
        )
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
      <ViewHeader
        count={list.state === "ready" ? rows.length : undefined}
        end={
          <>
            <AgentsSearchBox
              onChange={(search) => filterBy({ ...filters, search })}
              value={filters.search}
            />
            <AgentsFilterMenu
              hosts={options.machine.map(({ value, count }) => ({ host: value, count }))}
              onChange={(machines) => filterBy({ ...filters, machines })}
              selected={filters.machines}
            />
          </>
        }
        title="Agents"
      />
      {CHIP_FIELDS.every(({ of }) => of(filters).length === 0) ? null : (
        <FilterChips>
          {CHIP_FIELDS.map(({ field, name, of, without }) => {
            const picked = of(filters);
            return picked.length === 0 ? null : (
              <FilterChip
                field={name}
                key={field}
                onRemove={() => filterBy(without(filters))}
                operator={picked.length === 1 ? "is" : "is any of"}
                value={picked.map((value) => labelOf(field, value)).join(", ")}
              />
            );
          })}
        </FilterChips>
      )}
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>
        {peekedRow === undefined ? null : <AgentPeek agent={peekedRow} />}
      </div>
    </section>
  );
}
