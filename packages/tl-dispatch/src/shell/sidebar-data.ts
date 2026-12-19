import { useContext } from "react";
import {
  NAV_DESTINATIONS,
  NAV_NAMES,
  type NavDestination,
  type NavName,
} from "@/commands/destinations";
import type { CommandIcon } from "@/commands/schema";
import { totalUnreadReplies, unreadRepliesLabel, useHasOpenAgents } from "@/data/agent-pins";
import type { ReadFault } from "@/data/read";
import type { AuthenticatedUser } from "@/data/session";
import type { ShellRead } from "@/data/shell-read";
import {
  useAgentStates,
  usePinnedAgentRows,
  usePinnedIssues,
  usePrioritySummary,
  useProjects,
} from "@/data/sidebar";
import { useAddress } from "@/navigation/hooks";
import { pathUnder } from "@/navigation/path";
import type { RoutePath } from "@/navigation/routes";
import { AgentWorkspaceNavigation } from "@/upstream/shell";
import { useInboxRowCount } from "./inbox-count";
import { type PageLayout, useCurrentRoute } from "./page-layout";
import type { RowCount } from "./row-count";

interface SidebarDestination {
  name: NavName;
  label: string;
  icon: CommandIcon;
  page: RoutePath;
  current: boolean;
  count: RowCount | undefined;
}

/** A section's rows, none while its read is out or after it failed. */
export interface SectionRead<T> {
  rows: readonly T[] | undefined;
  fault: ReadFault | undefined;
}

function sectionOf<T, R>(read: ShellRead<readonly T[]>, row: (item: T) => R): SectionRead<R> {
  return { rows: read.data?.map(row), fault: read.fault };
}

/** Work under no priority or parked under one; none until the summary names a priority. */
export function priorityFaults(
  summary:
    | {
        empty?: string | null;
        work_under_no_priority: { count: number };
        priority_work_parked: { count: number };
      }
    | undefined
): number | undefined {
  if (summary === undefined || (summary.empty ?? "") !== "") return undefined;
  return summary.work_under_no_priority.count + summary.priority_work_parked.count;
}

/** The Agents row's count: the unread replies of every agent. */
export function useAgentsRowCount(): RowCount {
  const agents = useAgentStates();
  const unread = totalUnreadReplies(agents.data);
  return { count: unread, label: unreadRepliesLabel(unread), fault: agents.fault };
}

/** The Priorities row's count: the work off a priority. */
function usePrioritiesRowCount(): RowCount {
  const summary = usePrioritySummary();
  return { count: priorityFaults(summary.data), fault: summary.fault };
}

export interface SidebarItem {
  key: string;
  /** The issue's title or the project's name. */
  text: string;
  openAsks: number;
  current: boolean;
}

export interface SidebarAgent {
  sessionId: string;
  selected: boolean;
  unread: number;
}

export interface SidebarData {
  destinations: readonly SidebarDestination[];
  pinnedAgents: SectionRead<SidebarAgent>;
  /** An agent's view is open: a pinned agent's link replaces it rather than stacking on it. */
  inLiveView: boolean;
  /** The reader has agents open and the workspace that shows them is not on screen. */
  workspaceLink: boolean;
  pinnedIssues: SectionRead<SidebarItem>;
  projects: SectionRead<SidebarItem>;
}

/** What the page shows that a sidebar row can name: an issue, a project's own page. */
export function openOf(layout: PageLayout): {
  issue: string | undefined;
  project: string | undefined;
} {
  // An issue's page belongs to its project, but the project's row stays unlit there.
  return {
    issue: layout.issue,
    project: layout.issue === undefined ? layout.project : undefined,
  };
}

/** The sidebar's rows: the destinations with their counts, the pinned agents and issues, the projects. */
export function useSidebarData(user: Pick<AuthenticatedUser, "kind" | "login">): SidebarData {
  const { pathname } = useAddress();
  const open = openOf(useCurrentRoute().route?.layout ?? {});
  const workspace = useContext(AgentWorkspaceNavigation);
  const liveView = workspace?.activeSession ?? undefined;
  const hasOpenAgents = useHasOpenAgents(user.login);
  const counts: Partial<Record<NavName, RowCount>> = {
    inbox: useInboxRowCount(),
    agents: useAgentsRowCount(),
    priorities: usePrioritiesRowCount(),
  };
  const pinnedAgents = usePinnedAgentRows();
  const pinnedIssues = usePinnedIssues();
  const projects = useProjects();
  return {
    destinations: NAV_NAMES.filter((name) => name !== "settings" || user.kind === "user").map(
      (name) => {
        const { label, icon, route, members = [] }: NavDestination = NAV_DESTINATIONS[name];
        const current = [route, ...members].some((page) => pathUnder(page.path, pathname));
        return { name, label, icon, page: route, current, count: counts[name] };
      }
    ),
    pinnedAgents: {
      rows: pinnedAgents?.map((agent) => ({
        ...agent,
        selected: agent.sessionId === liveView,
      })),
      // The Agents row reads the same state, and its count's Retry reports a failure that can
      // clear; a refused state shows nothing in the sidebar.
      fault: undefined,
    },
    inLiveView: liveView !== undefined,
    workspaceLink: workspace?.shown !== true && hasOpenAgents,
    pinnedIssues: sectionOf(pinnedIssues, (pinned) => ({
      key: pinned.key,
      text: pinned.title,
      openAsks: pinned.open_asks,
      current: pinned.key === open.issue,
    })),
    projects: sectionOf(projects, (shown) => ({
      key: shown.key,
      text: shown.name,
      openAsks: shown.open_asks,
      current: shown.key === open.project,
    })),
  };
}
