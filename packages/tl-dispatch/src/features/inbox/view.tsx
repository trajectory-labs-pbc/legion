import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { cn } from "@legion/ui/lib/utils";
import { InboxIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { credentialsHoldEmptyList, SEARCH_QUERY_MAX } from "@/data/inbox/empty-list";
import { useInboxFolds } from "@/data/inbox/folds";
import { type InboxList, useInboxList } from "@/data/inbox/list";
import {
  credentialRequestsOf,
  oldestWaiting,
  useCredentialRequests,
  useInboxAsks,
} from "@/data/inbox/reads";
import { type InboxListRow, type RowOwner, rowFacts, rowOwner } from "@/data/inbox/row";
import { useSecretRequests } from "@/data/inbox/secret-requests";
import { useInboxMarks } from "@/data/inbox/selection";
import { useSession } from "@/data/session";
import { useInboxAddress, useInboxItem, useInboxSearch, usePageNavigate } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useUnfoldNamedRow } from "@/parts/fold-group";
import { useRecordList } from "@/parts/record-list";
import { HeaderSearch, ViewHeader } from "@/parts/view-header";
import { emptyList } from "./empty-list";
import { InboxGroups, type ListCursor } from "./list";
import { InboxListBoundary } from "./list-states";
import { InboxPane } from "./pane";
import { SecretRequests } from "./secret-requests";
import { InboxSelectionBar } from "./selection-bar";

const TABS = [
  { label: "Open", link: <PageLink page={routes.inbox.home} />, current: true },
  { label: "Answered", link: <PageLink page={routes.inbox.answers} />, current: false },
];

/** The list's rows in the order the keys walk them: the rows of each open group. */
function walkOrder(list: InboxList | undefined, folded: ReadonlySet<string>) {
  const rows = new Map<string, InboxListRow>();
  for (const group of list?.groups ?? []) {
    if (folded.has(group.key) && group.label !== undefined) continue;
    for (const row of group.rows) rows.set(rowFacts(row).id, row);
  }
  return rows;
}

/** The row the pane shows, kept while an answer takes it out of the list, with where it stood. */
interface Shown {
  row: InboxListRow;
  index: number;
}

/**
 * The Inbox: the header, the secret requests, and the list of the address with its groups. The
 * header says how long the oldest thing waiting on the reader has waited, where upstream drew a
 * banner over the list (TY3). From 1024 px it is a split view (IV8): the list at two fifths of the
 * width, and at the right the open row's reading pane, else an empty state, so nothing moves when a
 * row opens. Below that a row opens in a 480 px peek over the list, the whole width below 768 px. A
 * click or Enter opens a row; `j` and `k` move the highlight, and the pane follows.
 */
export function InboxView(): ReactNode {
  const address = useInboxAddress();
  const list = useInboxList(address);
  const asks = useInboxAsks();
  const requests = credentialRequestsOf(useCredentialRequests());
  const secrets = useSecretRequests();
  const session = useSession();
  const navigate = usePageNavigate();
  const [item, openItem] = useInboxItem();
  // The header's box, which `/` focuses (KC1): it narrows the list by the address's `?q=`.
  const [searchText, typeSearch] = useInboxSearch();
  const [folded, toggleFold] = useInboxFolds(address.group);
  const [shown, setShown] = useState<Shown>();
  // How many pages each group draws; a group starts on its first.
  const [pages, setPages] = useState<ReadonlyMap<string, number>>(() => new Map());
  const showMore = (key: string) =>
    setPages((current) => new Map(current).set(key, (current.get(key) ?? 1) + 1));

  const data = list.state === "ready" ? list.data : undefined;
  // `?item=` naming a row in a folded band opens that band, as upstream's Inbox does (LR7).
  const itemGroup =
    item === undefined
      ? undefined
      : data?.groups.find((group) => group.rows.some((row) => rowFacts(row).id === item));
  useUnfoldNamedRow(
    item,
    itemGroup?.key,
    itemGroup !== undefined && itemGroup.label !== undefined && folded.has(itemGroup.key),
    toggleFold
  );
  const rows = walkOrder(data, folded);
  const order = [...rows.keys()];
  const marks = useInboxMarks({ list: data, folded, pages, filters: address.filters });
  const openRow = item === undefined ? undefined : rows.get(item);
  const openIndex = item === undefined ? -1 : order.indexOf(item);
  // An answered row leaves the list at once; the pane keeps it until the answer lands.
  if (
    openRow !== undefined &&
    (shown === undefined || rowFacts(shown.row).id !== item || shown.index !== openIndex)
  ) {
    setShown({ row: openRow, index: openIndex });
  }
  const paneRow =
    openRow ?? (shown !== undefined && rowFacts(shown.row).id === item ? shown.row : undefined);

  // The pane keeps an answered row after it leaves the list, so its issue is still found.
  const rowOf = (id: string) =>
    rows.get(id) ?? (paneRow !== undefined && rowFacts(paneRow).id === id ? paneRow : undefined);
  const ownerOf = (id: string): RowOwner | undefined => {
    const row = rowOf(id);
    return row === undefined ? undefined : rowOwner(row);
  };
  // Enter opens the row in the pane; `o` opens what it belongs to: its issue, its document or its
  // agent's conversation, as upstream's `o` does.
  const { highlighted, highlight } = useRecordList({
    ids: order,
    peeked: item,
    enterPeeks: true,
    onPeek: openItem,
    hasPage: (id) => ownerOf(id) !== undefined,
    // `x`, Shift with an arrow, `$mod+a` and Escape (LR5).
    selection: {
      selected: marks.drawnMarks,
      set: marks.set,
      selectAll: marks.selectAll,
      clear: marks.clearSelection,
    },
    onOpen: (id) => {
      const owner = ownerOf(id);
      if (owner?.kind === "issue") navigate(routes.issue.issue, { params: { key: owner.key } });
      if (owner?.kind === "document") {
        navigate(routes.document.document, { params: { key: owner.project, slug: owner.slug } });
      }
      if (owner?.kind === "agent") {
        navigate(routes.agents.live, { params: { sessionId: owner.sessionId } });
      }
    },
  });
  const open = (id: string) => {
    highlight(id);
    openItem(id);
  };
  const cursor: ListCursor = {
    highlighted,
    open: item,
    onHighlight: highlight,
    onOpen: open,
    folded,
    onFold: toggleFold,
    marked: marks.marked,
    selecting: marks.drawnMarks.size > 0,
    onMark: (id, on) => marks.set([id], on),
  };
  // Once the answer lands, the row below takes the answered row's place, else the row above.
  const onAnswered = () => {
    const at = shown?.index ?? 0;
    const next = order[at] ?? order[at - 1];
    if (next === undefined) openItem(undefined);
    else open(next);
  };

  const empty =
    data !== undefined && data.groups.length === 0
      ? emptyList({
          address,
          words: data.words,
          viewer: data.viewer,
          agentName: data.agentName,
          credentialsHold: credentialsHoldEmptyList(requests),
        })
      : undefined;
  // The rows the list holds, once it is read; the dismissed view lists none here (FR3).
  const count =
    data === undefined || address.show === "dismissed"
      ? undefined
      : data.groups.reduce((sum, group) => sum + group.rows.length, 0);
  // Not under an agent filter nor in the Dismissed view, as upstream's banner was not.
  const oldest =
    address.agent === undefined && address.show !== "dismissed" && asks.state === "ready"
      ? oldestWaiting(
          asks.data,
          requests.requests,
          session.state === "ready" ? session.data.login : undefined
        )
      : undefined;
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader
        count={count}
        end={
          <>
            {oldest === undefined ? null : (
              <Text className="shrink-0" size="caption" tone="muted">
                Oldest <Time now={new Date(data?.now ?? Date.now())} value={new Date(oldest)} />
              </Text>
            )}
            <HeaderSearch
              label="Search asks"
              onChange={typeSearch}
              placeholder="Issue, title, question or author"
              title={`At most ${SEARCH_QUERY_MAX} characters`}
              value={searchText}
              wide
            />
          </>
        }
        tabs={TABS}
        title="Inbox"
      />
      <div className="relative flex min-h-0 flex-1">
        <div
          className="flex min-h-0 min-w-75 flex-1 flex-col lg:w-2/5 lg:flex-none"
          data-slot="inbox-list"
        >
          <div
            className="flex min-h-0 flex-1 flex-col overflow-y-auto"
            data-slot="inbox-list-scroll"
          >
            {marks.dismissWrite.refusal === undefined ? null : (
              <Text
                className="px-gutter py-2"
                render={<p />}
                role="alert"
                size="caption"
                tone="danger"
              >
                {marks.dismissWrite.refusal}
              </Text>
            )}
            <SecretRequests now={new Date(data?.now ?? Date.now())} read={secrets} />
            {address.show === "dismissed" ? null : (
              <InboxListBoundary
                empty={
                  empty === undefined ? null : (
                    <EmptyState
                      description={empty.sentence}
                      icon={<InboxIcon />}
                      title={empty.title}
                    />
                  )
                }
                grouped={address.group !== "none"}
                read={list}
              >
                {data === undefined ? null : (
                  <InboxGroups
                    cursor={cursor}
                    grouping={address.group}
                    list={data}
                    onShowMore={showMore}
                    pages={pages}
                  />
                )}
              </InboxListBoundary>
            )}
          </div>
          {/* The selection bar (R6), in a place of its height at the column's foot, so the list
              scrolls its last row above it. */}
          {marks.barShown ? (
            <div className="relative h-11 shrink-0" data-slot="inbox-selection-place">
              <InboxSelectionBar marks={marks} />
            </div>
          ) : null}
        </div>
        {paneRow === undefined ? (
          // The split view's right part while no row is open; it draws from 1024 px only.
          <div
            className="hidden min-h-0 flex-1 border-l border-border bg-card lg:flex"
            data-slot="inbox-no-item"
          >
            {count === undefined || count === 0 ? null : (
              <EmptyState
                description="Open a row with a click or Enter to read it here."
                icon={<InboxIcon />}
                title="No item open"
              />
            )}
          </div>
        ) : (
          <div
            className={cn(
              "absolute inset-y-0 right-0 z-20 flex min-h-0 w-120 max-w-full max-md:w-full",
              "lg:static lg:z-auto lg:w-auto lg:max-w-none lg:flex-1",
              panelMotion
            )}
            data-slot="inbox-pane-place"
          >
            <InboxPane onAnswered={onAnswered} row={paneRow} />
          </div>
        )}
      </div>
    </section>
  );
}
