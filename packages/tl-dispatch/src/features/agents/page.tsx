import { FilterChip, FilterChips } from "@legion/ui/blocks/filter-chips";
import { ListRow } from "@legion/ui/blocks/list-row";
import { ListView } from "@legion/ui/blocks/list-view";
import { SelectionBar } from "@legion/ui/blocks/selection-bar";
import { EmptyState } from "@legion/ui/blocks/states";
import { Checkbox } from "@legion/ui/components/checkbox";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { BotIcon } from "lucide-react";
import { type ReactNode, useRef } from "react";

import { CommandButton } from "@/commands/command-button";

import {
  AGENT_FILTER_FIELDS,
  type AgentFilterField,
  type AgentFilters,
  agentFilterSearch,
  agentFiltersOf,
  filtering,
  useAgentFilters,
} from "@/data/agent-filters";
import { type AgentRowFacts, useAgentsList } from "@/data/agents";
import { useBroadcastSending } from "@/data/broadcast-send";
import { lazyNamed } from "@/loading/lazy-named";
import { usePageNavigate, usePageSearch } from "@/navigation/hooks";
import { useNavigateWithState } from "@/navigation/page-state";
import { routes } from "@/navigation/routes";
import { GroupGlyph, StateMark } from "@/parts/agent-state";
import { useFoldGroups } from "@/parts/fold-group";
import { NeedsYouMark } from "@/parts/needs-you";
import { ReadView } from "@/parts/read-view";
import { useRecordList } from "@/parts/record-list";
import { AgentLink } from "@/parts/refs";
import { ViewHeader } from "@/parts/view-header";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";
import { BroadcastComposer, BroadcastSends, useSentToast } from "./broadcast-composer";
import { AgentsFilterMenu } from "./filter-menu";
import { AgentPeek } from "./peek";
import { AgentsSearchBox } from "./search-box";
import { agentsViews } from "./views";

// Upstream's page of an agent's document, loaded only where it opens.
const AgentArtifactPage = lazyNamed(
  () => import("@/upstream/views/agents/artifact"),
  "AgentArtifactPage"
);

/** Upstream's page of an agent's document, edited in the read view's type
 *  (`ReadingEditorProvider`). */
export function AgentArtifactRoutePage(): ReactNode {
  return (
    <ReadingEditorProvider>
      <AgentArtifactPage />
    </ReadingEditorProvider>
  );
}

/** One agent's row: its state, its name, then what it works on (from 768 px) and when it last
 *  acted (LR2). Its box, at its left edge, ticks it for a broadcast (LR5, LR6); Shift with the
 *  click ticks every row from the last one ticked. */
function AgentRow({
  agent,
  now,
  highlighted,
  current,
  selected,
  selecting,
  onHighlight,
  onSelect,
}: {
  agent: AgentRowFacts;
  now: Date;
  highlighted: boolean;
  current: boolean;
  selected: boolean;
  selecting: boolean;
  onHighlight: (sessionId: string) => void;
  onSelect: (sessionId: string, on: boolean, extend: boolean) => void;
}): ReactNode {
  return (
    <ListRow
      aria-current={current ? "true" : undefined}
      data-record-id={agent.sessionId}
      data-selected={selected ? "" : undefined}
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
      select={
        <Checkbox
          aria-label={`Select ${agent.name}`}
          checked={selected}
          onCheckedChange={(on, details) =>
            onSelect(
              agent.sessionId,
              on,
              details.event instanceof MouseEvent && details.event.shiftKey
            )
          }
        />
      }
      selecting={selecting}
      title={agent.name}
    />
  );
}

const NO_FILTERS: AgentFilters = { groups: [], machines: [], roles: [], search: "" };

/**
 * The Agents page: every live agent as a one-line row (its state, its name, what it works on and
 * when it last acted), in upstream's groups. It walks and opens as every list does (LR3, LR4):
 * `j` and `k` move the highlight, Enter and `o` open the conversation, the peek shows beside the
 * list in `?item=`, and Escape closes it. Upstream's filters narrow it from the address: the
 * groups, machines and roles picked (`?group=`, `?machine=`, `?role=`) and the words searched
 * (`?q=`, the header's search box). A machine's page and a `dispatch://role/` reference link here
 * with one picked. Each picked field is a chip under the header (LR9) that its × removes, and
 * Escape with no peek open removes them all. The header's Filter menu (F) ticks and unticks the
 * values of each field.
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
  // Once a send of this visit is the only one made, its broadcast opens, as upstream's page does.
  const openBroadcast = useNavigateWithState();
  const sentToast = useSentToast();
  const sending = useBroadcastSending(
    rows.map((row) => row.sessionId),
    ({ id, excluded }) => openBroadcast(routes.agents.broadcast, { id }, { excluded }),
    sentToast
  );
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
  const walk = folds.walk.map((agent) => agent.sessionId);
  const { selection, composer } = sending;
  const selecting = selection.selected.size > 0;
  // The row a Shift+click extends from: the last one ticked.
  const anchor = useRef<string | undefined>(undefined);
  const select = (sessionId: string, on: boolean, extend: boolean) => {
    const from = anchor.current === undefined ? -1 : walk.indexOf(anchor.current);
    const to = walk.indexOf(sessionId);
    selection.set(
      extend && from !== -1 && to !== -1
        ? walk.slice(Math.min(from, to), Math.max(from, to) + 1)
        : [sessionId],
      on
    );
    anchor.current = sessionId;
  };
  const { highlighted, highlight } = useRecordList({
    ids: walk,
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
    selection,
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
              onSelect={select}
              selected={selection.selected.has(agent.sessionId)}
              selecting={selecting}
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
            <AgentsFilterMenu filters={filters} onChange={filterBy} options={options} />
          </>
        }
        tabs={agentsViews("sessions")}
        title="Agents"
      />
      {AGENT_FILTER_FIELDS.every(({ of }) => of(filters).length === 0) ? null : (
        <FilterChips>
          {AGENT_FILTER_FIELDS.map(({ field, name, of, with: put }) => {
            const picked = of(filters);
            return picked.length === 0 ? null : (
              <FilterChip
                field={name}
                key={field}
                onRemove={() => filterBy(put(filters, []))}
                operator={picked.length === 1 ? "is" : "is any of"}
                value={picked.map((value) => labelOf(field, value)).join(", ")}
              />
            );
          })}
        </FilterChips>
      )}
      <div className="relative flex min-h-0 flex-1">
        {/* The list's column: the rows, then the sends and the composer at its foot, then the
            selection bar (LR5), in a place of its height so it covers no row. */}
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{body}</div>
          {sending.sends.length === 0 && composer === undefined ? null : (
            <div className="border-t border-border">
              {sending.sends.length === 0 ? null : (
                <BroadcastSends
                  onDiscard={sending.discard}
                  onRestore={sending.restore}
                  onRetry={sending.retry}
                  onStop={sending.stop}
                  restoreRefusal={sending.restoreRefusal}
                  sends={sending.sends}
                />
              )}
              {composer === undefined ? null : (
                <BroadcastComposer
                  composer={composer}
                  onDeselect={(sessionId) => selection.set([sessionId], false)}
                />
              )}
            </div>
          )}
          {selecting ? (
            <div className="relative h-11 shrink-0">
              {/* The one place the count shows (LR5). */}
              <SelectionBar count={selection.selected.size} message={selection.summary}>
                {selection.allMatching ? null : (
                  <CommandButton commandId="record-list.select-all" size="sm" variant="ghost" />
                )}
                <CommandButton commandId="record-list.close-peek" size="sm" variant="ghost" />
              </SelectionBar>
            </div>
          ) : null}
        </div>
        {peekedRow === undefined ? null : <AgentPeek agent={peekedRow} />}
      </div>
    </section>
  );
}
