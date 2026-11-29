import type {
  DeliveryPR,
  DeliveryRunDetail,
  DeliveryTimelineWithMeasures,
} from "@/upstream/contract";
import {
  buildPRListRows,
  compareIssueSort,
  leadTimeMinutes,
  NO_COMPONENT,
  NO_ISSUE,
  NO_PRIORITY,
  NO_SESSION,
  PLACEHOLDER_LABELS,
  type PRListRow,
  parentAgentLabel,
  ROW_HEIGHT_PX,
  scrollTopToShowRow,
  storedSessionTitle,
  visibleRowRange,
} from "@/upstream/logic/delivery";
import { deliveryRunQuery } from "@/upstream/queries";
import { type Read, useRead } from "./read";

export type { DeliveryRunDetail, DeliveryRunJobDetail } from "@/upstream/contract";
export type { PRListRow as DeliveryListRow };
/** Upstream's list draws only the rows in view, each this tall: the rows to draw at a scroll, and
 *  the scroll that brings a row into view. */
export { leadTimeMinutes, ROW_HEIGHT_PX, scrollTopToShowRow, visibleRowRange };

/** The list's columns a person can sort by, in upstream's order. */
export type DeliverySortId =
  | "merged"
  | "pr"
  | "title"
  | "issue"
  | "parentAgent"
  | "author"
  | "size"
  | "deployed"
  | "leadTime"
  | "rework";

/** A sort: its column and whether it runs from the largest down. */
export interface DeliverySort {
  readonly id: DeliverySortId;
  readonly desc: boolean;
}

/** Upstream's first sort: the newest merge first. */
export const DEFAULT_SORT: DeliverySort = { id: "merged", desc: true };

/** The next sort after a press on `id`'s header, as upstream's: the same column turns round, and
 *  another starts from the smallest. */
export const nextSort = (current: DeliverySort, id: DeliverySortId): DeliverySort =>
  current.id === id ? { id, desc: !current.desc } : { id, desc: false };

/** The window's merges as the list's rows: each label and sort key, its repository named short
 *  unless another repository of the window shares that name. */
export function deliveryRows(
  data: Pick<DeliveryTimelineWithMeasures, "prs" | "color_counts" | "session_groups">
): PRListRow[] {
  const prs = data.prs ?? [];
  const repos = [
    ...new Set([...Object.keys(data.color_counts?.repo ?? {}), ...prs.map((pr) => pr.repo)]),
  ];
  return buildPRListRows(prs, repos, data.session_groups ?? []);
}

type SortValue = number | string | boolean | undefined;

function sortValue(row: PRListRow, id: Exclude<DeliverySortId, "issue">): SortValue {
  switch (id) {
    case "merged":
      return row.mergedMs;
    case "pr":
      return row.prLabel;
    case "title":
      return row.pr.title;
    case "parentAgent":
      return row.parentAgentSort;
    case "author":
      return row.pr.author;
    case "size":
      return row.size;
    case "deployed":
      return row.deployedMs;
    case "leadTime":
      return row.leadTimeMinutes;
    case "rework":
      return row.pr.rework;
  }
}

/** Upstream's order of two rows: a row with no value for the column (no issue, not deployed, a
 *  placeholder agent) last in either direction, text with its runs of digits as numbers, and an
 *  issue by its priority, then its key. */
function compareRows(a: PRListRow, b: PRListRow, { id, desc }: DeliverySort): number {
  const direction = desc ? -1 : 1;
  if (id === "issue") {
    if (a.issueSort === undefined || b.issueSort === undefined) {
      return Number(a.issueSort === undefined) - Number(b.issueSort === undefined);
    }
    return direction * compareIssueSort(a.issueSort, b.issueSort);
  }
  const left = sortValue(a, id);
  const right = sortValue(b, id);
  if (left === undefined || right === undefined) {
    return Number(left === undefined) - Number(right === undefined);
  }
  if (typeof left === "string" && typeof right === "string") {
    return direction * left.localeCompare(right, undefined, { numeric: true });
  }
  return direction * (Number(left) - Number(right));
}

/** The rows in `sort`'s order. */
export const sortedRows = (rows: readonly PRListRow[], sort: DeliverySort): PRListRow[] =>
  [...rows].sort((a, b) => compareRows(a, b, sort));

/** A run's every job with its result, as Dispatch reads it from the pipeline, once asked for. */
export function useDeliveryRun(id: number): Read<DeliveryRunDetail> {
  return useRead(deliveryRunQuery(id));
}

/** What a pull request's detail says of it beyond its own fields, in words, as upstream's
 *  drill-down says it. */
export interface PRFacts {
  /** Its issue's priority, or why there is none. */
  readonly priority: string;
  /** Its issue's components by title, or why there are none. */
  readonly components: string;
  /** Its Parent agent: a group by its name, a session by its title, or No session. */
  readonly parentAgent: string;
  /** Its sessions, each with the title the read stores for it. */
  readonly sessions: readonly {
    readonly session: string;
    readonly storedTitle: string | undefined;
  }[];
  /** Merge to production in minutes, until it is deployed undefined. */
  readonly leadTimeMinutes: number | undefined;
}

const placeholder = (key: string) => PLACEHOLDER_LABELS[key] ?? key;

export function prFacts(
  pr: DeliveryPR,
  data: Pick<DeliveryTimelineWithMeasures, "components" | "session_groups" | "session_titles">
): PRFacts {
  const components = pr.components ?? [];
  return {
    priority: pr.issue === null ? placeholder(NO_ISSUE) : (pr.priority ?? placeholder(NO_PRIORITY)),
    components:
      pr.issue === null
        ? placeholder(NO_ISSUE)
        : components.length === 0
          ? placeholder(NO_COMPONENT)
          : components.map((id) => data.components?.[id]?.title ?? id).join(", "),
    parentAgent:
      pr.parent_agent === null
        ? placeholder(NO_SESSION)
        : parentAgentLabel(pr.parent_agent, data.session_groups ?? []),
    sessions: (pr.sessions ?? []).map((session) => ({
      session,
      storedTitle: storedSessionTitle(data.session_titles ?? {}, session),
    })),
    leadTimeMinutes: leadTimeMinutes(pr),
  };
}
