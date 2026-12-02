import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { InboxIcon } from "lucide-react";
import { type ComponentType, type ReactNode, useRef, useState } from "react";

import { useNextPress } from "@/commands/use-next-press";
import { credentialsHoldEmptyList, SEARCH_QUERY_MAX, searchText } from "@/data/inbox/empty-list";
import { useInboxList } from "@/data/inbox/list";
import {
  type CredentialPendingRow,
  type CredentialRequests,
  credentialRequestsOf,
  type InboxRow,
  useCredentialRequests,
  useInboxAsks,
} from "@/data/inbox/reads";
import { type InboxListRow, useReadingPaneSelection, useSnoozing } from "@/data/inbox/selection";
import { useSession } from "@/data/session";
import { useInboxAddress, useInboxFilter } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { type ListPane, ROW_FOCUS } from "@/parts/list";
import { ReadingSplit } from "@/parts/reading-split";
import { SearchBox } from "@/parts/search-box";
import { SPLIT_VIEW_QUERY, useInboxFillsWindow } from "@/parts/split-view";
import { ViewHeader } from "@/parts/view-header";
import { PHONE_VIEWPORT_QUERY, useMediaQuery } from "@/upstream/shell";
import { emptyList } from "./empty-list";
import { InPlaceReading } from "./in-place";
import { InboxGroups, useInboxBands } from "./list";
import { InboxListBoundary, useHeldInboxList } from "./list-states";

/** The reading pane's id, which the line beside it controls. */
const PANE_ID = "inbox-pane";

const TABS = [
  { label: "Inbox", link: <PageLink page={routes.inbox.home} />, current: true },
  { label: "Answered by you", link: <PageLink page={routes.inbox.answers} />, current: false },
];

/** Upstream's parts that the new Inbox draws until it rebuilds them. The page hands them over,
 *  since only the page reads the seam's views. */
export interface UpstreamInboxParts {
  CredentialRequestsSection: ComponentType<{ credentials: CredentialRequests }>;
  BlockedOnYou: ComponentType<{
    asks: readonly InboxRow[];
    credentialRequests?: readonly CredentialPendingRow[];
    viewer: string | undefined;
  }>;
  ReadingPane: ComponentType<{
    onAnswered: (askId: string) => void;
    onAssignWrite: (askId: string, live: boolean) => void;
    onSnoozeLive: (askId: string, live: boolean) => void;
    row: InboxListRow;
    viewer: string | undefined;
  }>;
}

/**
 * The new Inbox, which the "New Inbox" flag draws: the header, upstream's credential requests and its
 * Blocked on you, the list of the address with its groups, and upstream's reading pane on the row
 * a click opens: beside the list from 1024 px, at the share the reader drags it to, else in the
 * list's place, under a way back to the list. A row that leaves the reader's Inbox by itself while
 * it is read there brings the list back with the line "This item left your Inbox.". The Dismissed
 * view comes next. The pane has no Dismiss on a thread and
 * registers no hand-on with the list yet: the page gives upstream's `RowDismissContext` and
 * `AskHandOnLiveContext` with the parts that need them.
 */
export function InboxView({
  parts: { CredentialRequestsSection, BlockedOnYou, ReadingPane },
}: {
  parts: UpstreamInboxParts;
}): ReactNode {
  const address = useInboxAddress();
  const list = useHeldInboxList(useInboxList(address));
  const asks = useInboxAsks();
  const requests = credentialRequestsOf(useCredentialRequests());
  const session = useSession();
  const ready = list.state === "ready" && address.show !== "dismissed" ? list.data : undefined;
  const [snoozing, onSnoozeLive] = useSnoozing();
  const bands = useInboxBands(ready, address.group, snoozing);
  const listRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const paneShown = useMediaQuery(SPLIT_VIEW_QUERY);
  const phone = useMediaQuery(PHONE_VIEWPORT_QUERY);
  // Whether the row read in the list's place left the reader's Inbox by itself, so the list they
  // are back at says so: until their next key or press, a row read in the list's place again,
  // or a window wide enough for the pane.
  const [rowLeft, setRowLeft] = useState(false);
  useNextPress(rowLeft, () => setRowLeft(false));
  const pane = useReadingPaneSelection({
    address,
    candidates: ready?.candidates ?? [],
    groups: bands.bands,
    now: ready?.now ?? 0,
    listRef,
    paneRef,
    paneShown,
    rowsReady: ready !== undefined,
    snoozing,
    onSnoozeLive,
    // Not for a row that only left this list's filter, which is still in the Inbox.
    onOpenRowLeft: (id) => {
      if (list.state === "ready" && !list.data.inInbox(id)) setRowLeft(true);
    },
    openFoldedBand: bands.openFoldedBand,
  });
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const reading =
    pane.subject === undefined ? null : (
      <ReadingPane
        onAnswered={pane.onAnswered}
        onAssignWrite={pane.onAssignWrite}
        onSnoozeLive={pane.onSnoozeLive}
        row={pane.subject}
        viewer={viewer}
      />
    );
  // Below 1024 px the open row takes the place of the list and its header.
  const layout: "list" | "beside" | "in-place" =
    pane.subject === undefined ? "list" : paneShown ? "beside" : "in-place";
  if (rowLeft && (paneShown || layout === "in-place")) setRowLeft(false);
  const fills = useInboxFillsWindow();
  const filter = useInboxFilter();
  // A key that leaves the cut text as it was writes nothing (INB-71).
  const typeSearch = (typed: string) => {
    const q = searchText(typed);
    if (q !== address.q) filter({ ...address, q });
  };
  // Back to the row: the one the pane reads, else the list's first.
  const leaveSearch = () =>
    (pane.selectedRow() ?? listRef.current?.querySelector<HTMLElement>(ROW_FOCUS))?.focus();
  const paneKeys = {
    step: pane.step,
    canStep: pane.canStep,
    selectedRow: pane.selectedRow,
    region: paneRef,
    // The pane head's Open page, which upstream's `o` follows.
    openLink: () => paneRef.current?.querySelector<HTMLElement>("[data-inbox-owner]") ?? null,
    scroller: pane.scroller,
  };
  // From 1024 px the list drives the pane even before it shows a row.
  const listPane: ListPane | undefined =
    layout === "in-place"
      ? { ...paneKeys, kind: "in-place", close: pane.leave }
      : paneShown
        ? { ...paneKeys, kind: "beside" }
        : undefined;
  const empty =
    list.state === "ready" && list.data.groups.length === 0
      ? emptyList({
          address,
          words: list.data.words,
          viewer: list.data.viewer,
          agentName: list.data.agentName,
          credentialsHold: credentialsHoldEmptyList(requests),
        })
      : undefined;
  const listColumn = (
    // In a filled window (route.tsx) the list scrolls in itself and the header stays. The list
    // stays drawn while a row is read in its place, so Back finds it as it was.
    <div
      className={cn("min-h-0", fills && "scroll-pt-list-row-1 overflow-y-auto")}
      hidden={layout === "in-place"}
      ref={listRef}
    >
      {/* Hidden while neither part draws anything, so no empty gutter sits above the list. The
            gap spaces them, not their own margins: their marks are `display: contents`. */}
      <div className="flex flex-col gap-3 p-3 [&:not(:has(>[data-upstream-view]>*))]:hidden [&>[data-upstream-view]>*]:m-0">
        <CredentialRequestsSection credentials={requests} />
        {address.agent === undefined && address.show !== "dismissed" ? (
          <BlockedOnYou
            asks={asks.state === "ready" ? asks.data : []}
            credentialRequests={requests.requests}
            viewer={viewer}
          />
        ) : null}
      </div>
      {address.show === "dismissed" ? null : (
        <InboxListBoundary
          empty={
            empty === undefined ? null : (
              <EmptyState description={empty.sentence} icon={<InboxIcon />} title={empty.title} />
            )
          }
          read={list}
        >
          {list.state === "ready" ? (
            <InboxGroups
              bands={bands}
              grouping={address.group}
              list={list.data}
              pane={listPane}
              selection={pane}
            />
          ) : null}
        </InboxListBoundary>
      )}
    </div>
  );
  // One box at a time: its Escape is a command, which the store mounts once.
  const search = (
    <SearchBox
      className={phone ? "w-full" : "w-64"}
      label="Search asks"
      onLeave={leaveSearch}
      onType={typeSearch}
      placeholder="Issue, title, question or author"
      text={address.q ?? ""}
      title={`At most ${SEARCH_QUERY_MAX} characters`}
    />
  );
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {layout === "in-place" ? null : (
        <>
          <ViewHeader end={phone ? undefined : search} tabs={TABS} title="Inbox" />
          {/* On a phone the tabs fill the header, so the box takes its own line under it. */}
          {phone ? <div className="border-b border-border px-3 py-2">{search}</div> : null}
        </>
      )}
      {/* Always drawn, and empty while there is nothing to say, so a screen reader hears the
          line as it appears; empty, it takes no room. */}
      <Text
        className="px-3 pt-3 empty:sr-only"
        data-inbox-row-left=""
        render={<p />}
        role="status"
        tone="muted"
      >
        {rowLeft ? "This item left your Inbox." : null}
      </Text>
      {/* One grid whether the pane shows or not, so the list column is never drawn anew. */}
      <ReadingSplit
        className={cn("min-h-0 flex-1", fills && "grid-rows-[minmax(0,1fr)]")}
        inPlace={
          layout === "in-place" ? (
            <InPlaceReading onBack={pane.close} paneRef={paneRef}>
              {reading}
            </InPlaceReading>
          ) : null
        }
        list={listColumn}
        pane={
          layout === "beside" ? (
            <aside
              aria-label="Reading pane"
              className="min-h-0 min-w-0 overflow-y-auto p-3"
              data-inbox-pane=""
              id={PANE_ID}
              ref={paneRef}
            >
              {reading}
            </aside>
          ) : null
        }
        paneId={PANE_ID}
      />
    </section>
  );
}
