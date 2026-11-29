import {
  type InboxListRow,
  type InboxRoute,
  type InboxSelection,
  rowId,
  SNOOZE_PRESETS,
  useInboxSelection,
} from "@/upstream/logic/inbox";
import { drawnIds, type InboxList } from "./list";

export type { SnoozePreset } from "@/upstream/logic/inbox";
export { SNOOZE_PRESETS };

/** The Inbox's marks, as upstream's Inbox keeps them, with what the list's keys need. */
export interface InboxMarks extends InboxSelection {
  /** The marks on rows the list draws: a row in a folded group or behind Show more is not
   *  counted (INB-98). */
  readonly drawnMarks: ReadonlySet<string>;
  /** Marks the rows, or unmarks them with `on` false. */
  readonly set: (ids: readonly string[], on: boolean) => void;
}

/**
 * The Inbox's marks and the bar's two writes, through upstream's own selection: a mark is kept by
 * row id, drops when its row leaves both reads, and outlives a search, a fold or a page that hides
 * its row (INB-98, INB-342). The Snooze defers the marked asks the list draws; the Dismiss takes
 * out the marked threads, or under Select all every thread the address matches (INB-102, INB-103).
 */
export function useInboxMarks({
  list,
  folded,
  pages,
  filters,
}: {
  list: InboxList | undefined;
  folded: ReadonlySet<string>;
  /** How many pages each group draws, by its key. */
  pages: ReadonlyMap<string, number>;
  filters: InboxRoute["filters"];
}): InboxMarks {
  const rows = new Map<string, InboxListRow>();
  for (const group of list?.groups ?? []) {
    for (const row of group.rows) rows.set(rowId(row), row);
  }
  const drawn = list === undefined ? new Set<string>() : drawnIds(list, folded, pages);
  const marks = useInboxSelection({
    // The fork's Dismissed view draws no list, so no press names the list's narrowing.
    asOf: undefined,
    candidates: list?.answered ?? [],
    drawnIds: drawn,
    filters: filters ?? {},
    rows,
    showDismissed: false,
  });
  const { marked, onMark } = marks;
  return {
    ...marks,
    drawnMarks: new Set([...marked].filter((id) => drawn.has(id))),
    set: (ids, on) => {
      for (const id of ids) if (marked.has(id) !== on) onMark(id);
    },
  };
}
