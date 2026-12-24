import type { IssuePriority, IssueSummary } from "@/upstream/contract";
import {
  actorName,
  type IssueStatus,
  isIssueStatus,
  issuePriority,
  issueProject,
  issueStatuses,
  statusLabel,
  statusText,
} from "@/upstream/logic/issues";
import { compareTimestamps } from "@/upstream/logic/timestamps";

export type { IssuePriority, IssueStatus, IssueSummary };
export { isIssueStatus, issueProject, issueStatuses, statusLabel, statusText };

/** A status group (SP8): the statuses it holds, in lifecycle order. */
export interface StatusGroup {
  key: string;
  label: string;
  statuses: readonly [IssueStatus, ...IssueStatus[]];
}

/** The status groups of SP8, in their order. */
export const STATUS_GROUPS: readonly StatusGroup[] = [
  { key: "not-started", label: "Not started", statuses: ["triage", "icebox", "backlog"] },
  { key: "ready", label: "Ready", statuses: ["todo"] },
  {
    key: "in-flight",
    label: "In flight",
    statuses: ["in_progress", "testing", "needs_review", "retro"],
  },
  { key: "done", label: "Done", statuses: ["done"] },
];

/** The status group of a status; none for a status this app does not know. */
export function statusGroupOf(status: string): StatusGroup | undefined {
  return STATUS_GROUPS.find((group) => group.statuses.some((held) => held === status));
}

/** The priority the issue works at, its own or inherited, as the issue list reports it. */
export function priorityOf(issue: IssueSummary): IssuePriority | null {
  return issuePriority(issue).level;
}

export const PRIORITY_VALUES = ["p0", "p1", "p2", "p3", "none"] as const;
export type PriorityValue = (typeof PRIORITY_VALUES)[number];

const PRIORITY_NAMES: Readonly<Record<PriorityValue, string>> = {
  p0: "P0",
  p1: "P1",
  p2: "P2",
  p3: "P3",
  none: "No priority",
};

export const isPriorityValue = (value: string): value is PriorityValue =>
  PRIORITY_VALUES.some((held) => held === value);

export const priorityValue = (issue: IssueSummary): PriorityValue => {
  const level = priorityOf(issue);
  return level === null ? "none" : PRIORITY_VALUES[level];
};

export const priorityName = (value: string): string =>
  isPriorityValue(value) ? PRIORITY_NAMES[value] : value;

/** Every level a priority can take, the most urgent first; null is no priority. */
export const PRIORITY_LEVELS: readonly (IssuePriority | null)[] = [0, 1, 2, 3, null];

export const priorityLevelName = (level: IssuePriority | null): string =>
  PRIORITY_NAMES[level === null ? "none" : PRIORITY_VALUES[level]];

/** Who works the issue: the claim's holder, of any actor kind, else the assignee. */
export interface IssueHolder {
  /** The claim's actor kind (`session`, `user`, ...), or `assignee` with no claim. */
  kind: string;
  /** The holder as upstream names it: a session by its title, else its short id. */
  name: string;
}

export function holderOf(issue: Pick<IssueSummary, "assignee" | "claim">): IssueHolder | undefined {
  const actor = issue.claim?.actor;
  if (actor !== undefined) return { kind: actor.kind, name: actorName(actor) };
  return issue.assignee === null ? undefined : { kind: "assignee", name: issue.assignee };
}

/** The issue's labels; a row of an older Dispatch may carry none. */
export const labelsOf = (issue: IssueSummary): readonly string[] => issue.labels ?? [];

/** Newest update first, to the microsecond Dispatch writes. */
export const newestFirst = (a: IssueSummary, b: IssueSummary): number =>
  compareTimestamps(b.updated_at, a.updated_at);
