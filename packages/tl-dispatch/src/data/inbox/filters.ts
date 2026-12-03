import {
  DIMENSION_LABELS,
  dimensionValue,
  dimensionValueLabel,
  EVERYONE_FILTER_VALUE,
  filterCounts,
  INBOX_FILTER_FIELDS,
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

/** The Filter picker's fields, in its order: the address's four, then who the list is for. */
export const PICKER_FIELDS = ["type", "priority", "urgency", "project", "assignee"] as const;
export type PickerField = (typeof PICKER_FIELDS)[number];

/** Each field's name, as upstream's bar names it. */
export const PICKER_LABELS: Record<PickerField, string> = DIMENSION_LABELS;

/** One value of a field, with how many rows it holds under the other fields' filters. */
export interface PickerValue {
  value: string;
  label: string;
  count: number;
}

/** Who the list is for: no `?assignee=` is the reader alone, and an empty one everyone. */
const selectionOf = (address: InboxListAddress, viewer: string) => address.assignees ?? [viewer];

/** The values `field` holds in the address; for the assignee, who the list is for. */
export function chosenOf(
  field: PickerField,
  address: InboxListAddress,
  viewer: string
): readonly string[] {
  return field === "assignee" ? selectionOf(address, viewer) : (address.filters?.[field] ?? []);
}

/** The address with `field` holding `chosen`; no assignee at all is everyone, as upstream's. */
export function withChosen(
  address: InboxListAddress,
  field: PickerField,
  chosen: readonly string[]
): InboxListAddress {
  if (field === "assignee") return { ...address, assignees: chosen };
  const filters = { ...address.filters };
  if (chosen.length === 0) delete filters[field];
  else filters[field] = chosen;
  return { ...address, filters: Object.keys(filters).length === 0 ? undefined : filters };
}

/** How a field names a value; the reader's own login says it is theirs (INB-80). */
function labelOf(field: PickerField, value: string, viewer: string): string {
  if (field !== "assignee") return dimensionValueLabel(field, value);
  if (value === UNASSIGNED_FILTER_VALUE) return "Unassigned";
  return value === viewer ? `${value} (you)` : value;
}

/** The values a field lists before the address's own, in upstream's order (INB-76, INB-80):
 *  the fixed ones; the projects on the rows sorted, then No project; Unassigned, then the people. */
function vocabulary(
  field: PickerField,
  candidates: readonly InboxListRow[],
  viewer: string,
  people: readonly string[]
): readonly string[] {
  if (field === "priority") return INBOX_PRIORITY_VALUES;
  if (field === "urgency") return INBOX_URGENCY_VALUES;
  if (field === "type") return INBOX_TYPE_VALUES;
  if (field === "assignee") {
    // A login equal to a reserved word would mean the filter rather than the person.
    const reserved = [UNASSIGNED_FILTER_VALUE, EVERYONE_FILTER_VALUE];
    return [UNASSIGNED_FILTER_VALUE, ...people.filter((login) => !reserved.includes(login))];
  }
  const keys = new Set<string>();
  for (const row of candidates) {
    const value = dimensionValue(row, "project", viewer);
    if (value !== NO_FILTER_VALUE) keys.add(value);
  }
  return [...[...keys].sort((left, right) => left.localeCompare(right)), NO_FILTER_VALUE];
}

/** Whether a row passes every filter but `field`'s own, which that field counts against, so a
 *  value the narrowed list has rows for never reads 0 (INB-75). */
function matchesOthers(
  row: InboxListRow,
  field: PickerField,
  address: InboxListAddress,
  viewer: string
): boolean {
  return (
    INBOX_FILTER_FIELDS.every(
      (other: InboxFilterField) =>
        other === field || inFieldFilter(row, other, address.filters?.[other], viewer)
    ) &&
    (field === "assignee" || inAssigneeFilter(row, selectionOf(address, viewer), viewer))
  );
}

/**
 * A field's values, each with its count, in upstream's order, and then each value the address
 * holds that the list has no row for, so the reader always sees what they filter by (INB-76).
 */
export function pickerValues({
  field,
  address,
  candidates,
  viewer,
  people,
}: {
  field: PickerField;
  address: InboxListAddress;
  /** Every row the list could hold before the address narrows it. */
  candidates: readonly InboxListRow[];
  viewer: string;
  /** The people's logins, once read; none before. */
  people: readonly string[];
}): PickerValue[] {
  const chosen = chosenOf(field, address, viewer);
  const listed = vocabulary(field, candidates, viewer, people);
  const counts = filterCounts(
    candidates,
    field,
    (row) => matchesOthers(row, field, address, viewer),
    viewer
  );
  return [...listed, ...chosen.filter((value) => !listed.includes(value))].map((value) => ({
    value,
    label: labelOf(field, value, viewer),
    count: counts.get(value) ?? 0,
  }));
}

/** One set filter as a chip: `field | operator | value`, and the address its × leaves. */
export interface InboxChip {
  key: string;
  field: string;
  operator: string;
  value: string;
  without: InboxListAddress;
}

/** The address with no filter: the agent, the turn, the four fields and the assignee go, and
 *  the order, the grouping, the view and the search stay (INB-85). */
export const withoutFilters = (address: InboxListAddress): InboxListAddress => ({
  ...address,
  agent: undefined,
  assignees: undefined,
  filters: undefined,
  section: undefined,
});

/**
 * A chip for each filter that is set (R10): the agent, each of the four fields, and who the list
 * is for when it is not the reader alone. A field's chip names every value it holds.
 */
export function inboxChips(
  address: InboxListAddress,
  viewer: string,
  agentName: string | undefined
): InboxChip[] {
  const chips: InboxChip[] = [];
  if (address.agent !== undefined) {
    chips.push({
      key: "agent",
      field: "Agent",
      operator: "is",
      value: `${agentName ?? address.agent}${address.section === "needs-you" ? ", waiting on you" : ""}`,
      without: { ...address, agent: undefined, section: undefined },
    });
  }
  for (const field of PICKER_FIELDS) {
    // The reader's own list is the default, so it is no filter.
    if (field === "assignee" && isOwnList(selectionOf(address, viewer), viewer)) continue;
    const chosen = chosenOf(field, address, viewer);
    if (field !== "assignee" && chosen.length === 0) continue;
    chips.push({
      key: field,
      field: DIMENSION_LABELS[field],
      operator: chosen.length > 1 ? "is any of" : "is",
      value:
        chosen.length === 0 ? "Everyone" : chosen.map((v) => labelOf(field, v, viewer)).join(", "),
      without:
        field === "assignee"
          ? { ...address, assignees: undefined }
          : withChosen(address, field, []),
    });
  }
  return chips;
}
