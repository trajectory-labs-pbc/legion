import type { IssueSummary } from "@/upstream/contract";
import {
  actorName,
  type IssueStatus,
  isIssueStatus,
  issueStatuses,
  laneLabel,
  priorityLanes,
  statusText,
} from "@/upstream/logic/issues";

export type { IssueStatus };
export { isIssueStatus, issueStatuses, laneLabel, priorityLanes, statusText };

/** A status group (SP8): the statuses it holds, in lifecycle order. */
export interface StatusGroup {
  key: "not-started" | "ready" | "in-flight" | "done";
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

/** Who an issue is with: the holder of its claim, of any actor kind, or its assignee. */
export interface IssueHolder {
  /** The claim's actor kind (`session`, `user`, ...), or `assignee`. */
  kind: string;
  /** The holder as upstream names it: a session by its title, else its short id. */
  name: string;
}

/** Who works an issue now, by its claim; none where nobody holds it. */
export const holderOf = (claim: IssueSummary["claim"] | undefined): IssueHolder | undefined =>
  claim == null ? undefined : { kind: claim.actor.kind, name: actorName(claim.actor) };
