import {
  DIMENSION_LABELS,
  INBOX_GROUP_BYS,
  INBOX_SHOWS,
  INBOX_SORTS,
  type InboxShow,
  type InboxSort,
  MARK_ALL_REFUSED_TEXT,
  MARK_ALL_STOPPED_TEXT,
  THREAD_ORDER_LABELS,
  THREAD_ORDERS,
  type ThreadOrder,
  useMarkAllRead,
  useThreadOrder,
} from "@/upstream/logic/inbox";
import type { InboxGrouping, InboxList, InboxListAddress } from "./list";

export { type ThreadOrder, useThreadOrder };

/** One choice of a Display setting. */
export interface DisplayChoice<T extends string> {
  value: T;
  label: string;
}

const choices = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value): DisplayChoice<T> => ({ value, label: labels[value] }));

/** The choice a menu's `value` names, typed; none for a value the choices do not hold. */
export const choiceOf = <T extends string>(
  options: readonly DisplayChoice<T>[],
  value: string
): T | undefined => options.find((option) => option.value === value)?.value;

/** Group by: the new default first, then each of upstream's groupings, named as its View menu
 *  names them (INB-86). */
export const GROUP_CHOICES: readonly DisplayChoice<InboxGrouping>[] = [
  { value: "needs-you", label: "Needs you" },
  ...choices(INBOX_GROUP_BYS, { ...DIMENSION_LABELS, none: "None", "waiting-on": "Waiting on" }),
];

export const SORT_CHOICES = choices(INBOX_SORTS, { ...DIMENSION_LABELS, newest: "Newest first" });

export const SHOW_CHOICES = choices(INBOX_SHOWS, { dismissed: "Dismissed", inbox: "Inbox" });

export const THREAD_ORDER_CHOICES = choices(THREAD_ORDERS, THREAD_ORDER_LABELS);

/** The address with `sort`; the default, Newest first, leaves `?sort=` out. */
export const withSort = (address: InboxListAddress, sort: InboxSort): InboxListAddress => ({
  ...address,
  sort: sort === "newest" ? undefined : sort,
});

/** The address showing `show`; the Inbox leaves `?show=` out. */
export const withShow = (address: InboxListAddress, show: InboxShow): InboxListAddress => ({
  ...address,
  show: show === "dismissed" ? "dismissed" : undefined,
});

/** Mark all read over the list the view shows, as upstream's bar offers it (INB-90 to INB-93). */
export interface InboxMarkAll {
  offered: boolean;
  markAll: () => void;
  /** What the last press's failure says, beside the button (INB-92). */
  failure: string | undefined;
}

/**
 * Upstream's Mark all read over `list`: its filters, its rows, and its threads' read mark, which
 * it sends only under no typed text, as upstream's `narrowingMark` (INB-73).
 */
export function useInboxMarkAll(
  list: InboxList | undefined,
  address: InboxListAddress
): InboxMarkAll {
  const { offered, markAll, failure } = useMarkAllRead({
    asOf: list !== undefined && list.words.length === 0 ? list.asOf : undefined,
    filters: address.filters ?? {},
    rows: list?.rows ?? [],
  });
  return {
    offered,
    markAll,
    failure:
      failure === "refused"
        ? MARK_ALL_REFUSED_TEXT
        : failure === "stopped"
          ? MARK_ALL_STOPPED_TEXT
          : undefined,
  };
}
