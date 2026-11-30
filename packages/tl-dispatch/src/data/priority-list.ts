import type { ReactNode } from "react";

import type { IssueSummary, Priorities, PriorityRow } from "@/upstream/contract";
import { usePlainHeadline } from "@/upstream/data-hooks";
import {
  BACKLOG_STATUSES,
  buildPriorityItems,
  type IssueListing,
  issueProject,
  matchesPrioritySearch,
  ownerOf,
  PRIORITY_COLUMNS,
  PRIORITY_SORTING,
  type PriorityItem,
  readTableView,
  runningIssueStatuses,
  writeTableView,
} from "@/upstream/logic/priorities";
import { advancesIssuesQuery, prioritiesQuery } from "@/upstream/queries";
import { type Read, useRead } from "./read";

export {
  ISSUE_TITLE_MAX,
  NEVER_MOVED,
  NOTHING_KEPT,
  ownerOf,
  type PriorityItem,
  rankMove,
  selectIssues,
  textWriteLabel,
  usedOn,
  usePriorityWrites,
} from "@/upstream/logic/priorities";

/** The Priorities page as one read answers it: the priorities in their one order, each with its
 *  place and its counts, and the count of each fault. */
export interface PrioritiesPageFacts {
  readonly items: readonly PriorityItem[];
  /** Issues in flight under no priority. */
  readonly noPriority: number;
  /** Priority work standing in backlog or icebox. */
  readonly parked: number;
  /** What the page says with no priority: the server's words, else upstream's. */
  readonly empty: string;
}

function pageFacts(answer: Priorities): PrioritiesPageFacts {
  return {
    items: buildPriorityItems(answer.priorities ?? []),
    noPriority: answer.work_under_no_priority.count,
    parked: answer.priority_work_parked.count,
    empty: answer.empty ?? "No priority has been written yet.",
  };
}

/** The Priorities page's one read: the priorities and the counts of its two faults. */
export function usePrioritiesPage(): Read<PrioritiesPageFacts> {
  return useRead(prioritiesQuery(), { select: pageFacts });
}

/** The two faults, as the issue listing answers each (upstream's `PrioritiesPage`): the work in
 *  flight under no priority, and the work whose own row names a priority standing in backlog or
 *  icebox, with the move that put it there. */
export const FAULT_LISTINGS = {
  none: { advances: "none", statuses: runningIssueStatuses },
  backlog: { advances: "any", own: true, statuses: BACKLOG_STATUSES, moved: true },
} as const satisfies Record<string, IssueListing>;

/** A column of the list a reader sorts by or shows: upstream's column ids and headers. */
export type PriorityColumnId =
  | "order"
  | "title"
  | "owner"
  | "in-flight"
  | "waiting"
  | "backlog"
  | "closed"
  | "newest";

const COLUMN_IDS: readonly PriorityColumnId[] = [
  "order",
  "title",
  "owner",
  "in-flight",
  "waiting",
  "backlog",
  "closed",
  "newest",
];

/** Each column's header, as upstream's table names it. */
export const PRIORITY_HEADERS: Readonly<Record<PriorityColumnId, string>> = (() => {
  const found = new Map(PRIORITY_COLUMNS.map((column) => [column.id, column.header]));
  const of = (id: PriorityColumnId) => found.get(id) ?? id;
  return {
    order: of("order"),
    title: of("title"),
    owner: of("owner"),
    "in-flight": of("in-flight"),
    waiting: of("waiting"),
    backlog: of("backlog"),
    closed: of("closed"),
    newest: of("newest"),
  };
})();

const isColumn = (id: string): id is PriorityColumnId => COLUMN_IDS.some((column) => column === id);

/** What the reader sees of the list: one sort and the search, as the address holds them. */
export interface PriorityView {
  readonly sort: { readonly id: PriorityColumnId; readonly desc: boolean };
  readonly search: string;
}

/** The prefix of the list's view in the address (`p.sort`, `p.q`), as upstream's table has it. */
const PREFIX = "p";
const DEFAULT_SORT = { id: "order", desc: false } as const;

/** The list's view as `params` carries it; a sort of no column, or of none, is the one order. */
export function readPriorityView(params: URLSearchParams): PriorityView {
  const view = readTableView(params, PREFIX, PRIORITY_COLUMNS, PRIORITY_SORTING);
  const first = view.sorting[0];
  const sort =
    first !== undefined && isColumn(first.id) ? { id: first.id, desc: first.desc } : DEFAULT_SORT;
  return { sort, search: view.search };
}

/** `params` with the list's view written as `view`: a control at its default writes nothing, and
 *  every other key stays, the list's other controls of an upstream link included. */
export function writePriorityView(params: URLSearchParams, view: PriorityView): URLSearchParams {
  const kept = readTableView(params, PREFIX, PRIORITY_COLUMNS, PRIORITY_SORTING);
  return writeTableView(
    params,
    PREFIX,
    PRIORITY_COLUMNS,
    { ...kept, sorting: [view.sort], search: view.search, page: 0 },
    PRIORITY_SORTING
  );
}

/** What a column sorts a row by. */
const SORT_KEYS: Readonly<Record<PriorityColumnId, (item: PriorityItem) => number | string>> = {
  order: (item) => item.place,
  title: (item) => item.priority.title,
  owner: ownerOf,
  "in-flight": (item) => item.inFlight,
  waiting: (item) => item.waiting,
  backlog: (item) => item.backlog,
  closed: (item) => item.closed,
  newest: (item) => item.newest ?? "",
};

/** The rows the view shows: those the search finds by title or owner, in its sort, ties in the
 *  one order. */
export function viewRows(items: readonly PriorityItem[], view: PriorityView): PriorityItem[] {
  const key = SORT_KEYS[view.sort.id];
  const sign = view.sort.desc ? -1 : 1;
  return items
    .filter((item) => matchesPrioritySearch(item, view.search))
    .sort((a, b) => {
      const left = key(a);
      const right = key(b);
      const by =
        typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right));
      return by === 0 ? a.place - b.place : sign * by;
    });
}

/** The most of a description a row's excerpt holds, as upstream's row cuts it. */
const EXCERPT_MAX = 400;

/** A description's start as plain words, at most 400 characters, its references read as names,
 *  from the server's reading of it; `undefined` until the reading answers. `reads` draws nothing. */
export function usePriorityExcerpt(row: PriorityRow): {
  text: string | undefined;
  reads: ReactNode;
} {
  const plain = usePlainHeadline(row.description_tree, row.description, {
    max: EXCERPT_MAX,
    surface: "priority-description",
  });
  return { text: plain.text?.text, reads: plain.reads };
}

/** The keys of the open issues advancing a priority, by project. */
export type WorkByProject = ReadonlyMap<string, readonly string[]>;

function byProject(issues: readonly IssueSummary[]): WorkByProject {
  const grouped = new Map<string, string[]>();
  for (const issue of issues) {
    const project = issueProject(issue.key);
    const keys = grouped.get(project);
    if (keys === undefined) grouped.set(project, [issue.key]);
    else keys.push(issue.key);
  }
  return grouped;
}

/** The open issues advancing the priority `id`, by project, as upstream's page groups them for
 *  its "Open in" links: the same read as the work table's open listing. */
export function usePriorityWork(id: string): Read<WorkByProject> {
  return useRead(advancesIssuesQuery({ advances: id }, true), { select: byProject });
}
