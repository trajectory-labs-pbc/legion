import { type Filter, type PickerFilter, pickerFilter } from "@legion/ui/lib/filters";

import {
  DIMENSION_LABELS,
  dimensionValue,
  dimensionValueLabel,
  EVERYONE_FILTER_VALUE,
  filterCounts,
  INBOX_PRIORITY_VALUES,
  INBOX_TYPE_VALUES,
  INBOX_URGENCY_VALUES,
  type InboxFilterField,
  type InboxListRow,
  inAssigneeFilter,
  inFieldFilter,
  isOwnList,
  NO_FILTER_VALUE,
  UNASSIGNED_FILTER_VALUE,
} from "@/upstream/logic/inbox";
import type { InboxListAddress } from "./list";

export { INBOX_FILTER_FIELDS, type InboxFilterField } from "@/upstream/logic/inbox";

type InboxPickerFilter = PickerFilter<
  InboxListAddress,
  InboxListRow,
  InboxFilterField | "assignee"
>;

/** Who the list is for: no `?assignee=` is the reader alone, and an empty one everyone. */
export const selectionOf = (address: InboxListAddress, viewer: string) =>
  address.assignees ?? [viewer];

/** The projects on the rows sorted, then No project. */
function projects(rows: readonly InboxListRow[], viewer: string): readonly string[] {
  const keys = new Set<string>();
  for (const row of rows) {
    const value = dimensionValue(row, "project", viewer);
    if (value !== NO_FILTER_VALUE) keys.add(value);
  }
  return [...[...keys].sort((left, right) => left.localeCompare(right)), NO_FILTER_VALUE];
}

/** One of the address's four fields, which lists the values `vocabulary` gives. */
function fieldFilter(
  field: InboxFilterField,
  viewer: string,
  vocabulary: (rows: readonly InboxListRow[]) => readonly string[]
): InboxPickerFilter {
  return pickerFilter({
    key: field,
    label: DIMENSION_LABELS[field],
    chosen: (address) => address.filters?.[field] ?? [],
    withChosen: (address, chosen) => {
      const filters = { ...address.filters };
      if (chosen.length === 0) delete filters[field];
      else filters[field] = chosen;
      return { ...address, filters: Object.keys(filters).length === 0 ? undefined : filters };
    },
    keeps: (row, address) => inFieldFilter(row, field, address.filters?.[field], viewer),
    counts: (rows, counted) => filterCounts(rows, field, counted, viewer),
    vocabulary,
    valueLabel: (value) => dimensionValueLabel(field, value),
  });
}

/** Who the list is for: the reader alone by default, which shows no chip, and no one named for
 *  everyone. Its values are Unassigned, then the people. */
function assigneeFilter(viewer: string, people: readonly string[]): InboxPickerFilter {
  // A login equal to a reserved word would mean the filter rather than the person.
  const reserved = [UNASSIGNED_FILTER_VALUE, EVERYONE_FILTER_VALUE];
  const listed = [UNASSIGNED_FILTER_VALUE, ...people.filter((login) => !reserved.includes(login))];
  // The reader's own login says it is theirs (INB-80).
  const valueLabel = (value: string) => {
    const label = dimensionValueLabel("assignee", value);
    return value === viewer ? `${label} (you)` : label;
  };
  return pickerFilter({
    key: "assignee",
    label: DIMENSION_LABELS.assignee,
    chosen: (address) => selectionOf(address, viewer),
    withChosen: (address, chosen) => ({ ...address, assignees: chosen }),
    cleared: (address) => ({ ...address, assignees: undefined }),
    chipValues: (address) => {
      const chosen = selectionOf(address, viewer);
      if (isOwnList(chosen, viewer)) return [];
      return chosen.length === 0 ? ["Everyone"] : chosen.map(valueLabel);
    },
    keeps: (row, address) => inAssigneeFilter(row, selectionOf(address, viewer), viewer),
    counts: (rows, counted) => filterCounts(rows, "assignee", counted, viewer),
    vocabulary: () => listed,
    valueLabel,
  });
}

/** The Filter picker's filters, in its order: the address's four fields, then who the list is
 *  for. `people` are the logins the assignee lists, once read. */
export const inboxPickerFilters = (
  viewer: string,
  people: readonly string[] = []
): InboxPickerFilter[] => [
  fieldFilter("type", viewer, () => INBOX_TYPE_VALUES),
  fieldFilter("priority", viewer, () => INBOX_PRIORITY_VALUES),
  fieldFilter("urgency", viewer, () => INBOX_URGENCY_VALUES),
  fieldFilter("project", viewer, (rows) => projects(rows, viewer)),
  assigneeFilter(viewer, people),
];

/** The agent the list holds the asks of, and their turn alone under `?section=needs-you`, which
 *  the agent's link sets and no picker does (INB-84). */
export const agentFilter = (agentName: string | undefined): Filter<InboxListAddress> => ({
  key: "agent",
  label: "Agent",
  chipValues: ({ agent, section }) =>
    agent === undefined
      ? []
      : [`${agentName ?? agent}${section === "needs-you" ? ", waiting on you" : ""}`],
  cleared: (address) => ({ ...address, agent: undefined, section: undefined }),
});
