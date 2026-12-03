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
import { type InboxListAddress, selectionOf } from "./list";

/** Each field's name, as upstream's bar names it. */
export { DIMENSION_LABELS };

/** The Filter picker's fields, in its order: the address's four, then who the list is for. */
export const PICKER_FIELDS = ["type", "priority", "urgency", "project", "assignee"] as const;
export type PickerField = (typeof PICKER_FIELDS)[number];

/** One value of a field, with how many rows it holds under the other fields' filters. */
export interface PickerValue {
  value: string;
  label: string;
  count: number;
}

/** How the picker reads and writes one field of the address. */
interface FieldModel {
  /** The values the address holds. */
  chosen(address: InboxListAddress, viewer: string): readonly string[];
  withChosen(address: InboxListAddress, chosen: readonly string[]): InboxListAddress;
  /** The address with the field back at its default, as a chip's × leaves it. */
  without(address: InboxListAddress): InboxListAddress;
  /** Whether the field's own filter keeps a row. */
  keeps(row: InboxListRow, address: InboxListAddress, viewer: string): boolean;
  /** The values listed before the address's own, in upstream's order (INB-76, INB-80). */
  vocabulary(
    candidates: readonly InboxListRow[],
    viewer: string,
    people: readonly string[]
  ): readonly string[];
  label(value: string, viewer: string): string;
  /** Whether `chosen` is the default, which is no filter and shows no chip. */
  isDefault(chosen: readonly string[], viewer: string): boolean;
}

/** The projects on the rows sorted, then No project. */
function projects(candidates: readonly InboxListRow[], viewer: string): readonly string[] {
  const keys = new Set<string>();
  for (const row of candidates) {
    const value = dimensionValue(row, "project", viewer);
    if (value !== NO_FILTER_VALUE) keys.add(value);
  }
  return [...[...keys].sort((left, right) => left.localeCompare(right)), NO_FILTER_VALUE];
}

/** One of the address's four fields, with its fixed values or, for Project, the rows'. */
function addressField(field: InboxFilterField, fixed?: readonly string[]): FieldModel {
  const withChosen = (address: InboxListAddress, chosen: readonly string[]) => {
    const filters = { ...address.filters };
    if (chosen.length === 0) delete filters[field];
    else filters[field] = chosen;
    return { ...address, filters: Object.keys(filters).length === 0 ? undefined : filters };
  };
  return {
    chosen: (address) => address.filters?.[field] ?? [],
    withChosen,
    without: (address) => withChosen(address, []),
    keeps: (row, address, viewer) => inFieldFilter(row, field, address.filters?.[field], viewer),
    vocabulary: (candidates, viewer) => fixed ?? projects(candidates, viewer),
    label: (value) => dimensionValueLabel(field, value),
    isDefault: (chosen) => chosen.length === 0,
  };
}

/** Who the list is for: the reader alone by default, and no assignee at all is everyone, as
 *  upstream's. */
const assignee: FieldModel = {
  chosen: selectionOf,
  withChosen: (address, chosen) => ({ ...address, assignees: chosen }),
  without: (address) => ({ ...address, assignees: undefined }),
  keeps: (row, address, viewer) => inAssigneeFilter(row, selectionOf(address, viewer), viewer),
  vocabulary: (_candidates, _viewer, people) => {
    // A login equal to a reserved word would mean the filter rather than the person.
    const reserved = [UNASSIGNED_FILTER_VALUE, EVERYONE_FILTER_VALUE];
    return [UNASSIGNED_FILTER_VALUE, ...people.filter((login) => !reserved.includes(login))];
  },
  // The reader's own login says it is theirs (INB-80).
  label: (value, viewer) => {
    const label = dimensionValueLabel("assignee", value);
    return value === viewer ? `${label} (you)` : label;
  },
  isDefault: isOwnList,
};

const FIELDS: Record<PickerField, FieldModel> = {
  type: addressField("type", INBOX_TYPE_VALUES),
  priority: addressField("priority", INBOX_PRIORITY_VALUES),
  urgency: addressField("urgency", INBOX_URGENCY_VALUES),
  project: addressField("project"),
  assignee,
};

/** The values `field` holds in the address; for the assignee, who the list is for. */
export const chosenOf = (field: PickerField, address: InboxListAddress, viewer: string) =>
  FIELDS[field].chosen(address, viewer);

/** The address with `field` holding `chosen`. */
export const withChosen = (
  address: InboxListAddress,
  field: PickerField,
  chosen: readonly string[]
): InboxListAddress => FIELDS[field].withChosen(address, chosen);

/**
 * A field's values, each with its count, in upstream's order, and then each value the address
 * holds that the list has no row for, so the reader always sees what they filter by (INB-76).
 * A value counts the rows every other field's filter keeps, so a value the narrowed list has
 * rows for never reads 0 (INB-75).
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
  const model = FIELDS[field];
  const chosen = model.chosen(address, viewer);
  const listed = model.vocabulary(candidates, viewer, people);
  const counts = filterCounts(
    candidates,
    field,
    (row) =>
      PICKER_FIELDS.every((other) => other === field || FIELDS[other].keeps(row, address, viewer)),
    viewer
  );
  return [...listed, ...chosen.filter((value) => !listed.includes(value))].map((value) => ({
    value,
    label: model.label(value, viewer),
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
    const model = FIELDS[field];
    const chosen = model.chosen(address, viewer);
    if (model.isDefault(chosen, viewer)) continue;
    chips.push({
      key: field,
      field: DIMENSION_LABELS[field],
      operator: chosen.length > 1 ? "is any of" : "is",
      // Only the assignee filters with no value: everyone.
      value:
        chosen.length === 0 ? "Everyone" : chosen.map((v) => model.label(v, viewer)).join(", "),
      without: model.without(address),
    });
  }
  return chips;
}
