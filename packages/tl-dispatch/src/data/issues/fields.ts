import type { IssuePriority, IssueSummary } from "@/upstream/contract";
import {
  type IssueStatus,
  isIssueStatus,
  issuePriority,
  issueStatuses,
  statusLabel,
  statusText,
} from "@/upstream/logic/issues";
import { compareTimestamps } from "@/upstream/logic/timestamps";

export type { IssuePriority, IssueStatus, IssueSummary };
export { isIssueStatus, issueStatuses, statusLabel, statusText };

/** A status group (SP8): the statuses it holds, in lifecycle order. */
export interface StatusGroup {
  key: string;
  label: string;
  statuses: readonly IssueStatus[];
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

/** The project of an issue, the part of its key before the number. */
export function projectOf(key: string): string {
  const dash = key.lastIndexOf("-");
  return dash === -1 ? key : key.slice(0, dash);
}

/** Who works the issue: the claim's holder, a session or a person, else the assignee. */
export type IssueHolder =
  | { kind: "session"; id: string }
  | { kind: "person"; id: string; claimed: boolean };

export function holderOf(issue: IssueSummary): IssueHolder | undefined {
  const actor = issue.claim?.actor;
  if (actor?.kind === "session") return { kind: "session", id: actor.id };
  if (actor?.kind === "user") return { kind: "person", id: actor.id, claimed: true };
  return issue.assignee === null
    ? undefined
    : { kind: "person", id: issue.assignee, claimed: false };
}

/** The issue's labels; a row of an older Dispatch may carry none. */
export const labelsOf = (issue: IssueSummary): readonly string[] => issue.labels ?? [];

/** Newest update first, to the microsecond Dispatch writes. */
export const newestFirst = (a: IssueSummary, b: IssueSummary): number =>
  compareTimestamps(b.updated_at, a.updated_at);
