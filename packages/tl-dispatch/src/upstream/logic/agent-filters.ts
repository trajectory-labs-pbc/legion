// Upstream's filters of the Agents list: which rows a pick of groups, machines and roles and a
// search keep, the machines and roles the control offers, and how long a search the address
// holds. A module of its own, so only the Agents page's chunk loads it.
export {
  type AgentFilters,
  filterOptions,
  matchesFilters,
  searchWords,
  sessionIssueKeys,
} from "@upstream-dispatch/features/agents/agent-search";
export { capSearchQuery } from "@upstream-dispatch/lib/query-param";
