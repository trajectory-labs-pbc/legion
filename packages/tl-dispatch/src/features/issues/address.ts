import { type IssueSummary, isIssueStatus, priorityOf } from "@/data/issues/fields";
import type { PageSearchInput } from "@/navigation/page-route";
import { routes } from "@/navigation/routes";

/** The search keys of the Issues page's address. */
export type IssuesSearchKey = NonNullable<(typeof routes.issues.list)["search"]>[number];

/** The built-in views, in the order the tabs will list them. */
export const VIEWS = ["all", "mine", "triage", "pinned"] as const;
export type IssuesView = (typeof VIEWS)[number];

export const GROUPINGS = ["status", "project", "priority", "assignee", "none"] as const;
export type IssuesGrouping = (typeof GROUPINGS)[number];

export const ORDERS = ["priority", "updated"] as const;
export type IssuesOrder = (typeof ORDERS)[number];

/** The priority values, P0 to P3, then none: the filter's, the groups' and the rows'. */
export const PRIORITY_VALUES = ["p0", "p1", "p2", "p3", "none"] as const;
export type PriorityValue = (typeof PRIORITY_VALUES)[number];

const PRIORITY_NAMES: Readonly<Record<PriorityValue, string>> = {
  p0: "P0",
  p1: "P1",
  p2: "P2",
  p3: "P3",
  none: "No priority",
};

/** The one guard of a value in `list`. */
export const oneOf =
  <T extends string>(list: readonly T[]) =>
  (value: string | undefined): value is T =>
    list.some((item) => item === value);

const isView = oneOf(VIEWS);
const isGrouping = oneOf(GROUPINGS);
const isOrder = oneOf(ORDERS);
const isPriorityValue = oneOf(PRIORITY_VALUES);

/** The priority value an issue works at, its own or inherited. */
export const priorityValue = (issue: IssueSummary): PriorityValue => {
  const level = priorityOf(issue);
  return level === null ? "none" : PRIORITY_VALUES[level];
};

/** A priority value's name: `P0` to `P3`, `No priority`; any other value as written. */
export const priorityName = (value: string): string =>
  isPriorityValue(value) ? PRIORITY_NAMES[value] : value;

/** The assignee value that names the reader, so one link shows each reader their own issues. */
export const ME = "me";

/** The filters that hold values, in the picker's order. */
export const FILTER_KEYS = ["project", "status", "priority", "label", "assignee"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export type IssuesFilters = { readonly [Key in FilterKey]: readonly string[] };

/** The whole view, as the address holds it. `group` and `order` are as written: none takes the
 *  view's default, and a value the page does not know is kept so it can say so. */
export interface IssuesAddress {
  readonly view: IssuesView;
  readonly filters: IssuesFilters;
  readonly pinned: boolean;
  readonly group: string | undefined;
  readonly order: string | undefined;
}

interface ViewDefault {
  label: string;
  filters: Partial<IssuesFilters>;
  pinned: boolean;
  group: IssuesGrouping;
}

/** Each built-in view's name, filters and grouping. */
export const VIEW_DEFAULTS = {
  all: { label: "All issues", filters: {}, pinned: false, group: "status" },
  mine: { label: "Assigned to me", filters: { assignee: [ME] }, pinned: false, group: "project" },
  triage: { label: "Triage", filters: { status: ["triage"] }, pinned: false, group: "project" },
  pinned: { label: "Pinned", filters: {}, pinned: true, group: "project" },
} as const satisfies Record<IssuesView, ViewDefault>;

const NO_FILTERS: IssuesFilters = {
  project: [],
  status: [],
  priority: [],
  label: [],
  assignee: [],
};

/** A built-in view's own address: its filters, and no display choice, which takes its default. */
export function viewAddress(view: IssuesView): IssuesAddress {
  const own: ViewDefault = VIEW_DEFAULTS[view];
  return {
    view,
    filters: { ...NO_FILTERS, ...own.filters },
    pinned: own.pinned,
    group: undefined,
    order: undefined,
  };
}

/** The address read from its search keys; none for a bare address, which opens a view. A
 *  missing or unknown view is All issues. */
export function readIssuesAddress(
  all: (key: IssuesSearchKey) => readonly string[]
): IssuesAddress | undefined {
  if ((routes.issues.list.search ?? []).every((key) => all(key).length === 0)) return undefined;
  const [view] = all("view");
  return {
    view: isView(view) ? view : "all",
    filters: {
      project: all("project"),
      status: all("status"),
      priority: all("priority"),
      label: all("label"),
      assignee: all("assignee"),
    },
    pinned: all("pinned").includes("1"),
    group: all("group")[0],
    order: all("order")[0],
  };
}

/** The search keys that write `address`. */
export function issuesSearch(address: IssuesAddress): PageSearchInput<IssuesSearchKey> {
  return {
    view: address.view,
    ...address.filters,
    pinned: address.pinned ? "1" : undefined,
    group: address.group,
    order: address.order,
  };
}

/** The grouping the list draws: the address's, else the view's. */
export const shownGrouping = (address: IssuesAddress): IssuesGrouping =>
  isGrouping(address.group) ? address.group : VIEW_DEFAULTS[address.view].group;

/** The order the list draws: the address's, else priority then update. */
export const orderOf = (address: IssuesAddress): IssuesOrder =>
  isOrder(address.order) ? address.order : "priority";

const sameValues = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/**
 * Whether the address filters by its view's own filters alone: the list is the view's, an empty
 * one says so (ES1), and Clear filters has nothing to clear.
 */
export function viewFiltersShown(address: IssuesAddress): boolean {
  const own = viewAddress(address.view);
  return (
    address.pinned === own.pinned &&
    FILTER_KEYS.every((key) => sameValues(address.filters[key], own.filters[key]))
  );
}

/** The address as Clear filters leaves it (R4.7): its view's own filters, its display choices. */
export function withViewFilters(address: IssuesAddress): IssuesAddress {
  const own = viewAddress(address.view);
  return { ...address, filters: own.filters, pinned: own.pinned };
}

/**
 * Each value of the address the page does not know, named for the reader: a status, a priority,
 * a project once `projects` are read, a grouping or an order.
 */
export function unknownValues(
  address: IssuesAddress,
  projects: ReadonlyMap<string, string> | undefined
): readonly string[] {
  const named = (field: string, values: readonly string[]) =>
    values.map((value) => `${field} "${value}"`);
  const { status, priority, project } = address.filters;
  return [
    ...named(
      "status",
      status.filter((value) => !isIssueStatus(value))
    ),
    ...named(
      "priority",
      priority.filter((value) => !isPriorityValue(value))
    ),
    ...named("project", projects === undefined ? [] : project.filter((key) => !projects.has(key))),
    ...named(
      "group",
      address.group === undefined || isGrouping(address.group) ? [] : [address.group]
    ),
    ...named("order", address.order === undefined || isOrder(address.order) ? [] : [address.order]),
  ];
}
