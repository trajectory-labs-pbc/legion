import { useQuery } from "@tanstack/react-query";

import type { Agent } from "@/upstream/contract";
import {
  type AgentFilters,
  capSearchQuery,
  filterOptions,
  matchesFilters,
  searchWords,
  sessionIssueKeys,
} from "@/upstream/logic/agent-filters";
import { AGENT_GROUP_LABELS, AGENT_GROUPS, type AgentGroup } from "@/upstream/logic/agents";
import { agentsQuery, inboxQuery } from "@/upstream/queries";

import type { AgentGroupRows } from "./agents";

export type { AgentFilters } from "@/upstream/logic/agent-filters";

/** The Agents list's filter fields, as the address writes each. */
export type AgentFilterField = "group" | "machine" | "role";

/** Each filter field: its name, the values picked in it, and the filters with other values. */
export const AGENT_FILTER_FIELDS: readonly {
  readonly field: AgentFilterField;
  readonly name: string;
  readonly of: (filters: AgentFilters) => readonly string[];
  readonly with: (filters: AgentFilters, values: readonly string[]) => AgentFilters;
}[] = [
  {
    field: "group",
    name: "Group",
    of: (filters) => filters.groups,
    with: (filters, values) => ({
      ...filters,
      groups: AGENT_GROUPS.filter((group) => values.includes(group)),
    }),
  },
  {
    field: "machine",
    name: "Machine",
    of: (filters) => filters.machines,
    with: (filters, values) => ({ ...filters, machines: values }),
  },
  {
    field: "role",
    name: "Role",
    of: (filters) => filters.roles,
    with: (filters, values) => ({ ...filters, roles: values }),
  },
];

/** The address keys the filters live in: upstream's `?machine=`, `?role=` and `?q=`, and
 *  `?group=`, which upstream keeps in the page's state alone. */
export interface AgentFilterSearch {
  group?: string;
  machine?: string;
  role?: string;
  q?: string;
}

/** One value a filter field offers: what the address writes, what a person reads, and how many
 *  live agents it holds. */
export interface AgentFilterOption {
  readonly value: string;
  readonly label: string;
  readonly count: number;
}

export type AgentFilterOptions = Readonly<Record<AgentFilterField, readonly AgentFilterOption[]>>;

const listOf = (value: string | undefined): readonly string[] =>
  (value ?? "").split(",").filter((one) => one !== "");

/** The filters an address names. A group the app does not know is dropped. */
export function agentFiltersOf(search: AgentFilterSearch): AgentFilters {
  const groups = listOf(search.group);
  return {
    groups: AGENT_GROUPS.filter((group) => groups.includes(group)),
    machines: listOf(search.machine),
    roles: listOf(search.role),
    search: search.q ?? "",
  };
}

/** The address of `filters`, each list by commas as upstream writes it, the text capped as
 *  upstream caps it, and an empty field left out. */
export function agentFilterSearch(filters: AgentFilters): AgentFilterSearch {
  const search = capSearchQuery(filters.search);
  return {
    ...(filters.groups.length === 0 ? {} : { group: filters.groups.join(",") }),
    ...(filters.machines.length === 0 ? {} : { machine: filters.machines.join(",") }),
    ...(filters.roles.length === 0 ? {} : { role: filters.roles.join(",") }),
    ...(search === "" ? {} : { q: search }),
  };
}

/** Whether any filter is set. */
export const filtering = (filters: AgentFilters): boolean =>
  filters.groups.length + filters.machines.length + filters.roles.length > 0 ||
  searchWords(filters.search).length > 0;

/** How many of `agents` each value of `of` holds. */
function tally(agents: readonly Agent[], of: (agent: Agent) => readonly string[]) {
  const counts = new Map<string, number>();
  for (const agent of agents) {
    for (const value of of(agent)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/**
 * The Agents list as `filters` leaves it, by upstream's rule (`matchesFilters`): a row is kept
 * when its group, its machine and one of its roles are among those picked, a field with none
 * picked keeping every row, and when its title, directory, machine, session or the issue of one
 * of its open asks holds every word searched. With it, what each field offers: the four groups,
 * every machine and role a live agent has, and any the filter names that none has, so it can be
 * unticked, each with how many agents it holds.
 */
export function useAgentFilters(
  groups: readonly AgentGroupRows[],
  filters: AgentFilters
): { shown: readonly AgentGroupRows[]; options: AgentFilterOptions } {
  // Both reads are the list's own, which `useAgentsList` keeps fresh.
  const agents = useQuery({ ...agentsQuery(), refetchOnMount: false }).data ?? [];
  const inbox = useQuery(inboxQuery()).data ?? [];
  const byId = new Map(agents.map((agent) => [agent.session_id, agent]));
  const issueKeys = sessionIssueKeys(inbox);
  const words = searchWords(filters.search);
  const shown = groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => {
        const agent = byId.get(row.sessionId);
        return (
          agent !== undefined &&
          matchesFilters(agent, row.group, filters, words, issueKeys.get(row.sessionId) ?? [])
        );
      }),
    }))
    .filter((group) => group.rows.length > 0);
  const inGroup = new Map<AgentGroup, number>(
    groups.map((group) => [group.group, group.rows.length])
  );
  const { machines, roles } = filterOptions(agents, filters.machines, filters.roles);
  const onHost = tally(agents, (agent) => [agent.host]);
  const holding = tally(agents, (agent) => agent.roles ?? []);
  return {
    shown,
    options: {
      group: AGENT_GROUPS.map((group) => ({
        value: group,
        label: AGENT_GROUP_LABELS[group],
        count: inGroup.get(group) ?? 0,
      })),
      machine: machines.map((host) => ({ value: host, label: host, count: onHost.get(host) ?? 0 })),
      role: roles.map((role) => ({ value: role, label: role, count: holding.get(role) ?? 0 })),
    },
  };
}
