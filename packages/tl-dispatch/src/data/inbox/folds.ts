import { useFoldedGroups } from "@/upstream/data-hooks";
import type { InboxGrouping } from "./list";

/**
 * The folded groups of a grouping and the toggle of one, kept in the reader's browser as
 * upstream's Inbox keeps them, so both Inboxes fold alike: Snoozed starts folded, and once the
 * reader folds or opens a group, their choice is kept. "Needs you" keeps urgency's choice, since
 * its groups after Needs you are urgency's.
 */
export function useInboxFolds(
  grouping: InboxGrouping
): [ReadonlySet<string>, (key: string) => void] {
  const { folded, toggleFold } = useFoldedGroups(grouping === "needs-you" ? "urgency" : grouping);
  return [folded, toggleFold];
}
