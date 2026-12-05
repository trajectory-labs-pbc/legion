import { keepsRow, type PickerFilter, pickerFilter } from "@legion/ui/lib/filters";

import {
  type IssueSummary,
  issueStatuses,
  labelsOf,
  priorityOf,
  projectOf,
  statusText,
} from "@/data/issues/fields";
import { type FilterKey, type IssuesAddress, ME, PRIORITY_VALUES } from "./address";

/** What a filter reads beyond the row: the reader's login, their pins and the projects' names. */
export interface FilterContext {
  me: string;
  pinned: ReadonlySet<string> | undefined;
  projectName: (key: string) => string;
}

type IssuesFilter = PickerFilter<IssuesAddress, IssueSummary, FilterKey | "pinned">;

/** The priority value a row matches: `p0` to `p3`, or `none`. */
export const priorityValue = (issue: IssueSummary): string => {
  const level = priorityOf(issue);
  return level === null ? "none" : `p${level}`;
};

const PRIORITY_LABELS: Readonly<Record<string, string>> = {
  p0: "P0",
  p1: "P1",
  p2: "P2",
  p3: "P3",
  none: "No priority",
};

/** How many of the rows `counted` keeps hold each value. */
function countValues(
  rows: readonly IssueSummary[],
  counted: (row: IssueSummary) => boolean,
  valuesOf: (row: IssueSummary) => readonly string[]
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (!counted(row)) continue;
    for (const value of valuesOf(row)) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

const sorted = (values: Iterable<string>) =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b));

/** A filter whose values are alternatives a row matches when it holds one of them. */
function valuesFilter(
  key: FilterKey,
  label: string,
  valuesOf: (row: IssueSummary) => readonly string[],
  vocabulary: (rows: readonly IssueSummary[]) => readonly string[],
  valueLabel: (value: string) => string
): IssuesFilter {
  return pickerFilter({
    key,
    label,
    chosen: (address) => address.filters[key],
    withChosen: (address, chosen) => ({
      ...address,
      filters: { ...address.filters, [key]: chosen },
    }),
    keeps: (row, address) => {
      const chosen = address.filters[key];
      return chosen.length === 0 || valuesOf(row).some((value) => chosen.includes(value));
    },
    counts: (rows, counted) => countValues(rows, counted, valuesOf),
    vocabulary,
    valueLabel,
  });
}

/** The row's assignee, and `me` where it is the reader, so `assignee=me` matches it. */
const assigneeValues = (row: IssueSummary, me: string): readonly string[] => {
  if (row.assignee === null) return [];
  return row.assignee.toLowerCase() === me.toLowerCase() ? [ME, row.assignee] : [row.assignee];
};

/** Me, then the other assignees on the rows. */
const assigneeVocabulary = (rows: readonly IssueSummary[], me: string) => [
  ME,
  ...sorted(rows.flatMap((row) => assigneeValues(row, me))).filter(
    (value) => value !== ME && value.toLowerCase() !== me.toLowerCase()
  ),
];

/** The Filter picker's filters, in its order, which also decide the rows the list shows. */
export function issuesFilters({ me, pinned, projectName }: FilterContext): IssuesFilter[] {
  return [
    valuesFilter(
      "project",
      "Project",
      (row) => [projectOf(row.key)],
      (rows) => sorted(rows.map((row) => projectOf(row.key))),
      projectName
    ),
    valuesFilter(
      "status",
      "Status",
      (row) => [row.status],
      () => issueStatuses.filter((status) => status !== "done"),
      statusText
    ),
    valuesFilter(
      "priority",
      "Priority",
      (row) => [priorityValue(row)],
      () => PRIORITY_VALUES,
      (value) => PRIORITY_LABELS[value] ?? value
    ),
    valuesFilter("label", "Label", labelsOf, (rows) => sorted(rows.flatMap(labelsOf)), String),
    valuesFilter(
      "assignee",
      "Assignee",
      (row) => assigneeValues(row, me),
      (rows) => assigneeVocabulary(rows, me),
      (value) => (value === ME ? "Me" : value)
    ),
    pickerFilter({
      key: "pinned",
      label: "Pinned",
      chosen: (address) => (address.pinned ? ["1"] : []),
      withChosen: (address, chosen) => ({ ...address, pinned: chosen.includes("1") }),
      chipValues: (address) => (address.pinned ? ["Pinned by me"] : []),
      keeps: (row, address) => !address.pinned || pinned?.has(row.key) === true,
      counts: (rows, counted) =>
        countValues(rows, counted, (row) => (pinned?.has(row.key) === true ? ["1"] : [])),
      vocabulary: () => ["1"],
      valueLabel: () => "Pinned by me",
    }),
  ];
}

/** The rows every filter of the address keeps. */
export const filteredIssues = (
  rows: readonly IssueSummary[],
  address: IssuesAddress,
  filters: readonly IssuesFilter[]
): readonly IssueSummary[] => rows.filter((row) => keepsRow(filters, row, address));
