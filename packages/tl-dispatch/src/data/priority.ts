import type { IssueSummary, Priorities, PriorityRow } from "@/upstream/contract";
import { advancesIssuesQuery, prioritiesQuery } from "@/upstream/queries";
import { type Read, useRead } from "./read";

// An issue's priority and an ask's urgency, as the server's contract gives them.
export type { AskUrgency, IssuePriority } from "@/upstream/contract";
export type { PriorityRow };

/** The statuses whose work a priority counts as active, and those it counts as waiting. */
const ACTIVE = ["in_progress", "testing", "needs_review", "retro"];
const WAITING = ["triage", "todo"];

/** A priority's work as the row counts it: active, waiting, parked and closed in 7 days. */
export interface PriorityCounts {
  active: number;
  waiting: number;
  parked: number;
  closed: number;
  total: number;
}

/** The counts of a priority's work, from the server's count by status. */
export function priorityCounts(row: PriorityRow): PriorityCounts {
  const byStatus = row.work.by_status ?? {};
  const sum = (statuses: readonly string[]) =>
    statuses.reduce((total, status) => total + (byStatus[status] ?? 0), 0);
  const active = sum(ACTIVE);
  const waiting = sum(WAITING);
  const parked = sum(["backlog", "icebox"]);
  return {
    active,
    waiting,
    parked,
    closed: row.work.closed_last_7_days,
    total: active + waiting + parked + (byStatus.done ?? 0),
  };
}

const rowsOf = (answer: Priorities): PriorityRow[] => answer.priorities ?? [];

/** Every live priority, in the one order. */
export function usePriorities(): Read<PriorityRow[]> {
  return useRead(prioritiesQuery(), { select: rowsOf });
}

/** One priority, read from the list every page shares; `undefined` is one the list lacks. */
export function usePriority(id: string): Read<PriorityRow | undefined> {
  return useRead(prioritiesQuery(), {
    select: (answer) => rowsOf(answer).find((row) => row.id === id),
  });
}

/** The issues that advance a priority, every project's. */
export function usePriorityIssues(id: string): Read<IssueSummary[]> {
  return useRead(advancesIssuesQuery({ advances: id }));
}
