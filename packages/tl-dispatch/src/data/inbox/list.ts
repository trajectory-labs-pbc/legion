import type { InboxRow, MyReplyRow } from "@/upstream/contract";
import { useAgentText } from "@/upstream/data-hooks";
import {
  GROUP_PAGE,
  type GroupingContext,
  group,
  INBOX_FILTER_FIELDS,
  type InboxGroup,
  type InboxGroupBy,
  type InboxListRow,
  type InboxRoute,
  inAssigneeFilter,
  inFieldFilter,
  isOwnList,
  LATER_GROUP_KEY,
  matchesInboxSearch,
  rowId,
  sectionOf,
  sectionTitles,
  sortRows,
} from "@/upstream/logic/inbox";
import type { Read } from "../read";
import { failedTogether } from "../read-join";
import { isPerson, useSession } from "../session";
import { searchWordsOf } from "./empty-list";
import { useInboxAsks, useInboxThreads } from "./reads";

export type { InboxGroup } from "@/upstream/logic/inbox";

/** How the new Inbox groups its list: one of upstream's groupings, or "Needs you" (R3). */
export type InboxGrouping = InboxGroupBy | "needs-you";

/** The fields of the Inbox's address that decide which rows the list holds, and how. */
export type InboxListAddress = Omit<InboxRoute, "group"> & { group: InboxGrouping };

/** The key of the "Needs you" group, which its fold is kept under. */
export const NEEDS_YOU_GROUP_KEY = "needs-you";

/** The list as the view draws it: its groups, and whether it is the reader's own. */
export interface InboxList {
  groups: readonly InboxGroup[];
  /** Every row the list could hold before the address narrows it. */
  candidates: readonly InboxListRow[];
  /** The rows the list shows, narrowed and sorted, before its grouping. */
  rows: readonly InboxListRow[];
  /** The `as_of` of the threads read the list shows, the read mark Mark all read sends; none
   *  while the list reads no threads. */
  asOf: string | undefined;
  /** Whether the row with this id is in the reader's Inbox, whatever the address narrows. */
  inInbox: (id: string) => boolean;
  own: boolean;
  /** The signed-in person's login. */
  viewer: string;
  /** The search box's words. */
  words: readonly string[];
  /** The instant the list was grouped at, which its rows' ages read too. */
  now: number;
  /** The agent the list is narrowed to, by name; none without `?agent=`. */
  agentName: string | undefined;
}

/** Names an agent, as upstream's agent names do (`useAgentText().part`). */
type NameAgent = ReturnType<typeof useAgentText>["part"];

/** The rows a group draws on its first `pages` pages of upstream's 50, and how many of the rest
 *  wait behind Show more. */
export function pageOfRows<Row>(
  rows: readonly Row[],
  pages: number
): { drawn: readonly Row[]; held: number } {
  const drawn = rows.slice(0, pages * GROUP_PAGE);
  return { drawn, held: rows.length - drawn.length };
}

/** How many rows the next Show more draws: a page, or the rest. */
export const nextPageSize = (held: number) => Math.min(held, GROUP_PAGE);

/** Whether a group's rows are all of one urgency, which its header then shows (LR7). */
export const groupShowsUrgency = (grouping: InboxGrouping, key: string) =>
  key !== LATER_GROUP_KEY &&
  (grouping === "urgency" || (grouping === "needs-you" && key !== NEEDS_YOU_GROUP_KEY));

// An agent filter and `?section=needs-you` narrow the list to asks, as upstream's do.
const asksOnly = ({ agent, section }: InboxListAddress) =>
  agent !== undefined || section === "needs-you";

/**
 * "Needs you" first: the rows of upstream's first band (`human`), so each thread and each ask
 * whose turn is a person's and that is not snoozed. Then each other ask by its urgency, and the
 * snoozed asks last, in Later (INB-56, INB-57, INB-59).
 */
function needsYouGroups(rows: readonly InboxListRow[], context: GroupingContext): InboxGroup[] {
  const needsYou = (row: InboxListRow) => sectionOf(row, context.now) === "human";
  const first = rows.filter(needsYou);
  return [
    ...(first.length === 0
      ? []
      : [{ key: NEEDS_YOU_GROUP_KEY, label: context.titles.human, rows: first }]),
    // Upstream's urgency grouping puts the snoozed asks in Later, last.
    ...group(
      rows.filter((row) => !needsYou(row)),
      "urgency",
      context
    ),
  ];
}

/**
 * The list for its address, as upstream's Inbox narrows and sorts it: the agent, the turn, who it
 * is for, the search text and the four fields. Then the address's grouping.
 */
/** Who the list is for: no `?assignee=` is the reader alone, and an empty one everyone. */
export const selectionOf = (address: InboxListAddress, viewer: string) =>
  address.assignees ?? [viewer];

export function inboxList({
  asks,
  threads,
  address,
  viewer,
  now,
  nameAgent,
  asOf,
}: {
  asks: readonly InboxRow[];
  threads: readonly MyReplyRow[];
  asOf?: string;
  address: InboxListAddress;
  /** The signed-in person's login. */
  viewer: string;
  now: number;
  nameAgent: NameAgent;
}): InboxList {
  const { agent, section } = address;
  const fromAgent = asks.filter(
    (ask) => agent === undefined || (ask.author.kind === "session" && ask.author.id === agent)
  );
  // The agent as its asks wrote it (its stamped title), or its id alone when none is listed.
  const agentAuthor = fromAgent[0]?.author;
  const askRows: InboxListRow[] = fromAgent
    .map((ask) => ({ kind: "ask" as const, ask }))
    .filter((row) => section !== "needs-you" || sectionOf(row, now) === "human");
  const threadRows: InboxListRow[] = asksOnly(address)
    ? []
    : threads.map((thread) => ({ kind: "thread", thread }));
  const selection = selectionOf(address, viewer);
  const words = searchWordsOf(address.q);
  const candidates = [...askRows, ...threadRows];
  const narrowed = candidates.filter(
    (row) =>
      inAssigneeFilter(row, selection, viewer) &&
      matchesInboxSearch(row, words) &&
      INBOX_FILTER_FIELDS.every((field) =>
        inFieldFilter(row, field, address.filters?.[field], viewer)
      )
  );
  const sorted = sortRows(narrowed, address.sort ?? "newest", viewer);
  const context = { now, titles: sectionTitles(selection, viewer), viewer };
  return {
    candidates,
    rows: sorted,
    asOf,
    inInbox: (id) =>
      asks.some((ask) => rowId({ kind: "ask", ask }) === id) ||
      threads.some((thread) => rowId({ kind: "thread", thread }) === id),
    groups:
      address.group === "needs-you"
        ? needsYouGroups(sorted, context)
        : group(sorted, address.group, context),
    own: isOwnList(selection, viewer),
    viewer,
    words,
    now,
    agentName:
      agent === undefined
        ? undefined
        : nameAgent(
            agentAuthor === undefined
              ? { sessionId: agent, storedTitle: undefined }
              : { actor: agentAuthor }
          ),
  };
}

/**
 * The Inbox's list for its address: the asks, and the reader's threads where the list holds
 * them. The Dismissed view, which is paged, comes with the list's paging.
 */
export function useInboxList(address: InboxListAddress): Read<InboxList> {
  const session = useSession();
  const asks = useInboxAsks();
  const agentText = useAgentText();
  const threadsShown = isPerson(session) && address.show !== "dismissed" && !asksOnly(address);
  const threads = useInboxThreads({ enabled: threadsShown });
  const reads = threadsShown ? [session, asks, threads] : [session, asks];
  const failed = failedTogether(reads);
  if (failed !== undefined) return failed;
  if (session.state !== "ready" || asks.state !== "ready") return { state: "loading" };
  if (threadsShown && threads.state !== "ready") return { state: "loading" };
  const shownThreads = threadsShown && threads.state === "ready" ? threads.data : undefined;
  const list = inboxList({
    asks: asks.data,
    threads: shownThreads?.rows ?? [],
    asOf: shownThreads?.as_of,
    address,
    viewer: session.data.login,
    now: Date.now(),
    nameAgent: agentText.part,
  });
  return {
    state: "ready",
    data: list,
    refreshError: reads
      .map((read) => (read.state === "ready" ? read.refreshError : undefined))
      .find((error) => error !== undefined),
  };
}
