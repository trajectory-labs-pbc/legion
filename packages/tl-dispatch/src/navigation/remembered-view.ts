import type { InboxListAddress } from "@/data/inbox/list";
import { useUserPreference } from "@/data/preferences";
import {
  buildInboxPath,
  INBOX_FILTER_FIELDS,
  type InboxFilterField,
  parseInboxSearch,
} from "@/upstream/routes";

/** The part of the Inbox's address that this browser remembers for its reader. No group is the
 *  "Needs you" grouping, which upstream's Inbox reads as its own default. */
type RememberedView = Pick<
  ReturnType<typeof parseInboxSearch>,
  "assignees" | "filters" | "group" | "sort"
>;

const readView = (stored: string | null): RememberedView => {
  const { assignees, filters, group, sort } = parseInboxSearch(stored ?? "");
  return { assignees, filters, group, sort };
};
const writeView = (view: RememberedView): string => buildInboxPath(view).slice(1);

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

/** `remembered` with what the reader changed between two addresses. What a link narrowed by itself
 *  is not theirs, so it is not remembered. */
export function rememberedAfter(
  remembered: RememberedView,
  before: InboxListAddress,
  after: InboxListAddress
): RememberedView {
  const next = { ...remembered };
  if (!same(before.assignees, after.assignees)) next.assignees = after.assignees;
  if (before.sort !== after.sort) next.sort = after.sort;
  if (before.group !== after.group) {
    next.group = after.group === "needs-you" ? undefined : after.group;
  }
  const filters: Partial<Record<InboxFilterField, readonly string[]>> = { ...remembered.filters };
  for (const field of INBOX_FILTER_FIELDS) {
    const chosen = after.filters?.[field];
    if (!same(before.filters?.[field], chosen)) filters[field] = chosen ?? [];
  }
  return readView(writeView({ ...next, filters }));
}

/** An address that says nothing takes the remembered view; any other says what it shows. */
export const withRemembered = (
  address: InboxListAddress,
  { group, ...view }: RememberedView
): InboxListAddress => ({ ...address, ...view, group: group ?? address.group });

/** Whether `view` narrows or orders the list at all. */
export const remembersView = (view: RememberedView): boolean => writeView(view) !== "";

/** The reader's remembered view, under upstream's key, so both Inboxes share it. */
export const useRememberedView = () => useUserPreference("inbox.view", readView, writeView);
