// The palette's four filters as its chips and menus read them, upstream's chip words split into
// the field, operator and value a fork filter chip shows; and the three operator forms the words
// can use. Only the palette's rows read it.
import {
  issueStatuses,
  issueStatusLabel,
  SEARCH_OPERATOR_EXCLUDE,
  SEARCH_OPERATOR_OR,
  SEARCH_OPERATOR_PHRASE,
  type SearchBarFilters,
  type SearchFilterName,
  searchFilterChips,
} from "@/upstream/logic/search";

export type { SearchFilterName };

/** Each filter's words before its value, as upstream's chip says them (`Project INFRA`). */
const FIELDS: Readonly<Record<SearchFilterName, { field: string; operator: string }>> = {
  project: { field: "Project", operator: "is" },
  status: { field: "Status", operator: "is" },
  author: { field: "Author", operator: "is" },
  updatedSince: { field: "Updated", operator: "since" },
};

/** The prefix upstream's label puts before the value. */
const PREFIX: Readonly<Record<SearchFilterName, string>> = {
  project: "Project ",
  status: "Status ",
  author: "Author ",
  updatedSince: "Updated since ",
};

/** The filters set, in upstream's order, each as a chip's field, operator and value. */
export function filterChipsOf(filters: SearchBarFilters, today?: Date) {
  return searchFilterChips(filters, today).map(({ label, name }) => ({
    name,
    ...FIELDS[name],
    value: label.slice(PREFIX[name].length),
  }));
}

/** The statuses the Status menu lists, in the board's order. */
export const STATUS_OPTIONS: readonly { text: string; value: string }[] = issueStatuses.map(
  (status) => ({ text: issueStatusLabel(status), value: status })
);

/** The three operator forms the search reads, each as a person writes it and what it does. */
export const OPERATOR_FORMS = [
  { form: '"two words"', name: SEARCH_OPERATOR_PHRASE, what: "the phrase, in that order" },
  { form: "this OR that", name: SEARCH_OPERATOR_OR, what: "either word" },
  { form: "-word", name: SEARCH_OPERATOR_EXCLUDE, what: "hits without that word" },
] as const;
