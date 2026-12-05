import {
  type IssueSummary,
  newestFirst,
  priorityOf,
  projectOf,
  STATUS_GROUPS,
  statusGroupOf,
} from "@/data/issues/fields";
import type { BandGroup } from "@/parts/list";
import type { IssuesGrouping, IssuesOrder } from "./address";

/** What a group's name reads: the projects' names, and the reader's login. */
export interface GroupContext {
  me: string;
  projectName: (key: string) => string;
}

/** The rows in `order`: by priority, none last, then the newest update; or the newest update. */
export function orderIssues(
  rows: readonly IssueSummary[],
  order: IssuesOrder
): readonly IssueSummary[] {
  if (order === "updated") return [...rows].sort(newestFirst);
  const rank = (row: IssueSummary) => priorityOf(row) ?? Number.POSITIVE_INFINITY;
  return [...rows].sort((a, b) => rank(a) - rank(b) || newestFirst(a, b));
}

/** The rows by a key, each bucket in the rows' order. */
function bucketsOf(
  rows: readonly IssueSummary[],
  keyOf: (row: IssueSummary) => string
): Map<string, IssueSummary[]> {
  const buckets = new Map<string, IssueSummary[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const bucket = buckets.get(key);
    if (bucket === undefined) buckets.set(key, [row]);
    else bucket.push(row);
  }
  return buckets;
}

const OTHER_STATUSES = "other";
const NO_ASSIGNEE = "";
const NO_PRIORITY = "none";
const byName = (a: string, b: string) => a.localeCompare(b);

/** The status groups of SP8 that hold rows, in their order; the page lists open issues, so no
 *  Done, and a status this app does not know last. */
function statusGroups(rows: readonly IssueSummary[]): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => statusGroupOf(row.status)?.key ?? OTHER_STATUSES);
  const known = STATUS_GROUPS.filter((group) => group.key !== "done").map((group) => ({
    key: group.key,
    label: group.label,
  }));
  return [...known, { key: OTHER_STATUSES, label: "Other statuses" }].flatMap(({ key, label }) => {
    const held = buckets.get(key);
    return held === undefined ? [] : [{ key: `status:${key}`, label, rows: held }];
  });
}

function priorityGroups(rows: readonly IssueSummary[]): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => String(priorityOf(row) ?? NO_PRIORITY));
  return ["0", "1", "2", "3", NO_PRIORITY].flatMap((key) => {
    const held = buckets.get(key);
    const label = key === NO_PRIORITY ? "No priority" : `P${key}`;
    return held === undefined ? [] : [{ key: `priority:${key}`, label, rows: held }];
  });
}

function projectGroups(
  rows: readonly IssueSummary[],
  { projectName }: GroupContext
): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => projectOf(row.key));
  return [...buckets.keys()].sort(byName).map((key) => ({
    key: `project:${key}`,
    label: projectName(key),
    rows: buckets.get(key) ?? [],
  }));
}

/** A group per assignee by login, the reader's own named so; No assignee last. */
function assigneeGroups(
  rows: readonly IssueSummary[],
  { me }: GroupContext
): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => row.assignee?.toLowerCase() ?? NO_ASSIGNEE);
  const people = [...buckets.keys()].filter((key) => key !== NO_ASSIGNEE).sort(byName);
  return [...people, NO_ASSIGNEE].flatMap((key) => {
    const held = buckets.get(key);
    if (held === undefined) return [];
    const label =
      key === NO_ASSIGNEE
        ? "No assignee"
        : key === me.toLowerCase()
          ? `${held[0]?.assignee ?? key} (you)`
          : (held[0]?.assignee ?? key);
    return [{ key: `assignee:${key}`, label, rows: held }];
  });
}

/**
 * The rows in their groups, each group's rows in `order`. With no grouping, one group with no
 * header; an empty list has no group.
 */
export function groupIssues(
  rows: readonly IssueSummary[],
  grouping: IssuesGrouping,
  order: IssuesOrder,
  context: GroupContext
): readonly BandGroup<IssueSummary>[] {
  const ordered = orderIssues(rows, order);
  switch (grouping) {
    case "status":
      return statusGroups(ordered);
    case "priority":
      return priorityGroups(ordered);
    case "project":
      return projectGroups(ordered, context);
    case "assignee":
      return assigneeGroups(ordered, context);
    case "none":
      return ordered.length === 0 ? [] : [{ key: "all", label: undefined, rows: ordered }];
  }
}
