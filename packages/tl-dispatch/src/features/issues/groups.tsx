import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import type { ReactNode } from "react";

import {
  type IssueSummary,
  issueProject,
  newestFirst,
  priorityOf,
  STATUS_GROUPS,
  statusGroupOf,
} from "@/data/issues/fields";
import type { BandGroup } from "@/parts/list";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";
import {
  type IssuesGrouping,
  type IssuesOrder,
  PRIORITY_VALUES,
  priorityName,
  priorityValue,
} from "./address";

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
const byName = (a: string, b: string) => a.localeCompare(b);

/** A header's glyph; the header's name already says it. */
const decor = (glyph: ReactNode) => <span aria-hidden="true">{glyph}</span>;

/** The status groups of SP8 that hold rows, in their order, each with its first status's glyph;
 *  the page lists open issues, so no Done, and a status this app does not know last. */
function statusGroups(rows: readonly IssueSummary[]): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => statusGroupOf(row.status)?.key ?? OTHER_STATUSES);
  const known = STATUS_GROUPS.filter((group) => group.key !== "done").map((group) => ({
    key: group.key,
    label: group.label,
    glyph: decor(<StatusGlyph status={group.statuses[0] ?? ""} />),
  }));
  return [...known, { key: OTHER_STATUSES, label: "Other statuses", glyph: undefined }].flatMap(
    ({ key, label, glyph }): BandGroup<IssueSummary>[] => {
      const held = buckets.get(key);
      return held === undefined ? [] : [{ key: `status:${key}`, label, glyph, rows: held }];
    }
  );
}

function priorityGroups(rows: readonly IssueSummary[]): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, priorityValue);
  return PRIORITY_VALUES.flatMap((value): BandGroup<IssueSummary>[] => {
    const held = buckets.get(value);
    if (held === undefined) return [];
    // Every row of a bucket works at its priority; No priority draws no bars.
    const rank = { priority: priorityOf(held[0]) };
    const glyph =
      value === "none"
        ? undefined
        : decor(<PriorityBars label={priorityName(value)} rank={rank} />);
    return [{ key: `priority:${value}`, label: priorityName(value), glyph, rows: held }];
  });
}

function projectGroups(
  rows: readonly IssueSummary[],
  { projectName }: GroupContext
): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => issueProject(row.key));
  return [...buckets.keys()].sort(byName).map((key) => ({
    key: `project:${key}`,
    label: projectName(key),
    rows: buckets.get(key) ?? [],
  }));
}

/** A person's initial in a small avatar. */
const initialAvatar = (name: string) => (
  <Avatar size="sm">
    <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
  </Avatar>
);

/** A group per assignee by login, the reader's own named so, each with the assignee's avatar;
 *  No assignee last. */
function assigneeGroups(
  rows: readonly IssueSummary[],
  { me }: GroupContext
): BandGroup<IssueSummary>[] {
  const buckets = bucketsOf(rows, (row) => row.assignee?.toLowerCase() ?? NO_ASSIGNEE);
  const people = [...buckets.keys()].filter((key) => key !== NO_ASSIGNEE).sort(byName);
  return [...people, NO_ASSIGNEE].flatMap((key): BandGroup<IssueSummary>[] => {
    const held = buckets.get(key);
    if (held === undefined) return [];
    if (key === NO_ASSIGNEE) return [{ key: "assignee:", label: "No assignee", rows: held }];
    const name = held[0]?.assignee ?? key;
    const label = key === me.toLowerCase() ? `${name} (you)` : name;
    return [{ key: `assignee:${key}`, label, glyph: decor(initialAvatar(name)), rows: held }];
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
