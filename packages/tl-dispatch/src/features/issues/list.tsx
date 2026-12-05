import {
  type IssueSummary,
  isIssueStatus,
  isPriorityValue,
  issueProject,
  issueStatuses,
  labelsOf,
  newestFirst,
  PRIORITY_VALUES,
  priorityName,
  priorityOf,
  priorityValue,
  statusText,
} from "@/data/issues/fields";
import { type IssuesContext, useIssuesSource } from "@/data/issues/list";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { defineList, sortedValues } from "@/parts/list-page";
import { assigneeValues, assigneeVocabulary, ME } from "./filters";
import { ISSUE_GROUPINGS } from "./groups";
import { issueRow } from "./row";

const PINNED = "1";
const OPEN_STATUSES = issueStatuses.filter((status) => status !== "done");
const rank = (issue: IssueSummary) => priorityOf(issue) ?? Number.POSITIVE_INFINITY;

export const ISSUES = defineList<IssueSummary, IssuesContext>()({
  route: routes.issues.list,
  useSource: useIssuesSource,
  rowKey: (issue) => issue.key,
  rowLink: (issue) => <PageLink page={routes.issue.issue} params={{ key: issue.key }} />,
  views: {
    all: { label: "All issues", filters: {}, group: "status" },
    mine: { label: "Assigned to me", filters: { assignee: [ME] }, group: "project" },
    triage: { label: "Triage", filters: { status: ["triage"] }, group: "project" },
    pinned: { label: "Pinned", filters: { pinned: [PINNED] }, group: "project" },
  },
  home: "mine",
  filters: {
    project: {
      label: "Project",
      valuesOf: (issue) => [issueProject(issue.key)],
      vocabulary: (issues) => sortedValues(issues.map((issue) => issueProject(issue.key))),
      valueLabel: (key, { projectName }) => projectName(key),
      known: (key, { projects }) => projects === undefined || projects.has(key),
    },
    status: {
      label: "Status",
      valuesOf: (issue) => [issue.status],
      vocabulary: () => OPEN_STATUSES,
      valueLabel: statusText,
      known: isIssueStatus,
    },
    priority: {
      label: "Priority",
      valuesOf: (issue) => [priorityValue(issue)],
      vocabulary: () => PRIORITY_VALUES,
      valueLabel: priorityName,
      known: isPriorityValue,
    },
    label: {
      label: "Label",
      valuesOf: labelsOf,
      vocabulary: (issues) => sortedValues(issues.flatMap(labelsOf)),
      valueLabel: (label) => label,
      known: () => true,
    },
    assignee: {
      label: "Assignee",
      valuesOf: (issue, { me }) => assigneeValues(issue, me),
      vocabulary: (issues, { me }) => assigneeVocabulary(issues, me),
      valueLabel: (value) => (value === ME ? "Me" : value),
      known: () => true,
    },
    pinned: {
      label: "Pinned",
      valuesOf: (issue, { pinned }) => (pinned?.has(issue.key) === true ? [PINNED] : []),
      vocabulary: () => [PINNED],
      valueLabel: (value) => (value === PINNED ? "Pinned by me" : value),
      known: (value) => value === PINNED,
    },
  },
  groupings: ISSUE_GROUPINGS,
  orders: {
    priority: {
      label: "Priority, then updated",
      compare: (a, b) => rank(a) - rank(b) || newestFirst(a, b),
    },
    updated: { label: "Updated", compare: newestFirst },
  },
  row: issueRow,
  words: {
    title: "Issues",
    noun: "the issues",
    loading: "Loading issues",
    failed: "Dispatch did not send the issues.",
    empty: { title: "No open issues", description: (view) => `${view} holds no open issue.` },
    noMatch: { title: "No matching issues", description: "No open issue matches these filters." },
  },
});
