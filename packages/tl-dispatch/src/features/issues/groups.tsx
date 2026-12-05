import { Avatar, AvatarFallback } from "@legion/ui/ui/avatar";
import type { ReactNode } from "react";

import {
  type IssueSummary,
  issueProject,
  PRIORITY_VALUES,
  priorityName,
  priorityOf,
  priorityValue,
  STATUS_GROUPS,
  statusGroupOf,
} from "@/data/issues/fields";
import type { IssuesContext } from "@/data/issues/list";
import { byName, flat, groupedBy } from "@/parts/list-page";
import { PriorityBars } from "@/parts/priority";
import { StatusGlyph } from "@/parts/status";

const OTHER_STATUSES = "other";
const NO_ASSIGNEE = "";
// The page lists open issues, so it has no Done group.
const OPEN_GROUPS = STATUS_GROUPS.filter((group) => group.key !== "done");

// Hidden from a screen reader: the header's name already says it.
const decor = (glyph: ReactNode) => <span aria-hidden="true">{glyph}</span>;

const status = groupedBy<IssueSummary, IssuesContext>({
  label: "Status group",
  keyOf: (issue) => statusGroupOf(issue.status)?.key ?? OTHER_STATUSES,
  keys: () => [...OPEN_GROUPS.map((group) => group.key), OTHER_STATUSES],
  head: (key) => {
    const group = OPEN_GROUPS.find((held) => held.key === key);
    if (group === undefined) return { label: "Other statuses" };
    return { label: group.label, glyph: decor(<StatusGlyph status={group.statuses[0]} />) };
  },
});

const project = groupedBy<IssueSummary, IssuesContext>({
  label: "Project",
  keyOf: (issue) => issueProject(issue.key),
  keys: byName,
  head: (key, _issues, { projectName }) => ({ label: projectName(key) }),
});

const priority = groupedBy<IssueSummary, IssuesContext>({
  label: "Priority",
  keyOf: priorityValue,
  keys: () => PRIORITY_VALUES,
  head: (value, [first]) => {
    const label = priorityName(value);
    if (value === "none") return { label };
    // Every issue of the group works at its priority, so the first gives the bars.
    return {
      label,
      glyph: decor(<PriorityBars label={label} rank={{ priority: priorityOf(first) }} />),
    };
  },
});

const assignee = groupedBy<IssueSummary, IssuesContext>({
  label: "Assignee",
  keyOf: (issue) => issue.assignee?.toLowerCase() ?? NO_ASSIGNEE,
  keys: (held) => [...byName(held.filter((key) => key !== NO_ASSIGNEE)), NO_ASSIGNEE],
  head: (key, [first], { me }) => {
    if (key === NO_ASSIGNEE) return { label: "No assignee" };
    const name = first.assignee ?? key;
    const avatar = (
      <Avatar size="sm">
        <AvatarFallback>{name.charAt(0).toUpperCase()}</AvatarFallback>
      </Avatar>
    );
    return { label: key === me?.toLowerCase() ? `${name} (you)` : name, glyph: decor(avatar) };
  },
});

export const ISSUE_GROUPINGS = { status, project, priority, assignee, none: flat<IssueSummary>() };

export type IssuesGrouping = keyof typeof ISSUE_GROUPINGS;
