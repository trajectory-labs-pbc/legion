import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { type ComponentType, type ReactNode, useMemo, useRef, useState } from "react";
import { CommandButton } from "@/commands/command-button";
import { InboxIcon } from "@/commands/icons";
import { useNextPress } from "@/commands/use-next-press";
import { credentialsHoldEmptyList } from "@/data/inbox/empty-list";
import { useInboxList } from "@/data/inbox/list";
import {
  type CredentialRequests,
  credentialRequestsOf,
  useCredentialRequests,
} from "@/data/inbox/reads";
import {
  INBOX_PANE_PARTS,
  type InboxListRow,
  RowsLeftContext,
  rowId,
  useReadingPaneSelection,
  useSnoozing,
} from "@/data/inbox/selection";
import { useSession } from "@/data/session";
import { useInboxAddress } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { listSelection, ROW_FOCUS } from "@/parts/list";
import { ReadingSplit } from "@/parts/reading-split";
import { SPLIT_VIEW_QUERY, useInboxFillsWindow } from "@/parts/split-view";
import { ViewHeader } from "@/parts/view-header";
import { useMediaQuery } from "@/upstream/shell";
import { useInboxBar } from "./bar";
import { emptyList } from "./empty-list";
import { InPlaceReading } from "./in-place";
import { InboxGroups, useInboxBands } from "./list";
import { InboxListBoundary, useHeldInboxList } from "./list-states";
import { InboxRowKeys } from "./row-keys";
import { InboxSearch } from "./search";

/** The reading pane's id, which the line beside it controls. */
const PANE_ID = "inbox-pane";

const TABS = [
  { label: "Inbox", link: <PageLink page={routes.inbox.home} />, current: true },
  {
    label: "Done",
    link: <PageLink page={routes.inbox.home} search={{ show: "done" }} />,
    current: false,
  },
];

/** Upstream's parts that the new Inbox draws until it rebuilds them. The page hands them over,
 *  since only the page reads the seam's views. */
export interface UpstreamInboxParts {
  CredentialRequestsSection: ComponentType<{ credentials: CredentialRequests }>;
  ReadingPane: ComponentType<{
    onAnswered: (askId: string) => void;
    row: InboxListRow;
    viewer: string | undefined;
  }>;
}

/**
 * The new Inbox, which the "New Inbox" flag draws: the header, upstream's credential requests,
 * the list of the address with its groups, and upstream's reading pane on the row
 * a click opens: beside the list from 1024 px, in the width the list leaves it, else in the
 * list's place, under a way back to the list. A row that leaves the reader's Inbox by itself while
 * it is read there brings the list back with the line "This item left your Inbox.". Done is
 * upstream's whole Inbox (page.tsx). The pane has no Dismiss on a thread: the page gives no
 * `RowDismissContext`. The page gives upstream's ask writes (`InboxAskWrites`).
 */
export function InboxView({
  parts: { CredentialRequestsSection, ReadingPane },
}: {
  parts: UpstreamInboxParts;
}): ReactNode {
  const address = useInboxAddress();
  const list = useHeldInboxList(useInboxList(address));
  const requests = credentialRequestsOf(useCredentialRequests());
  const session = useSession();
  const ready = list.state === "ready" ? list.data : undefined;
  const snoozing = useSnoozing();
  const bands = useInboxBands(ready, address.group, snoozing);
  const listRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const paneShown = useMediaQuery(SPLIT_VIEW_QUERY);
  // Whether the row read in the list's place left the reader's Inbox by itself, so the list they
  // are back at says so: until their next key or press, a row read in the list's place again,
  // or a window wide enough for the pane.
  const [rowLeft, setRowLeft] = useState(false);
  useNextPress(rowLeft, () => setRowLeft(false));
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const pane = useReadingPaneSelection({
    address,
    candidates: ready?.candidates ?? [],
    groups: bands.bands,
    now: ready?.now ?? 0,
    listRef,
    paneRef,
    paneShown,
    rowsReady: ready !== undefined,
    // Not for a row that only left this list's filter, which is still in the Inbox.
    onOpenRowLeft: (id) => {
      if (list.state === "ready" && !list.data.inInbox(id)) setRowLeft(true);
    },
    openFoldedBand: bands.openFoldedBand,
    viewer,
  });
  // A row the pane keeps for the reader's writing after it left the Inbox: the page says so, and
  // the pane draws no control that needs it listed.
  const left =
    pane.subject !== undefined &&
    pane.keptForWriting &&
    ready?.inInbox(rowId(pane.subject)) === false
      ? rowId(pane.subject)
      : undefined;
  const rowsLeft = useMemo(() => new Set(left === undefined ? [] : [left]), [left]);
  const reading =
    pane.subject === undefined ? null : (
      <RowsLeftContext value={rowsLeft}>
        <ReadingPane onAnswered={pane.onAnswered} row={pane.subject} viewer={viewer} />
      </RowsLeftContext>
    );
  // Below 1024 px the open row takes the place of the list and its header.
  const { layout, listPane } = listSelection(pane, {
    paneRef,
    paneShown,
    reading: pane.subject !== undefined,
    ...INBOX_PANE_PARTS,
  });
  if (rowLeft && (paneShown || layout === "in-place")) setRowLeft(false);
  const bar = useInboxBar({
    address,
    list: list.state === "ready" ? list.data : undefined,
    viewer,
    shown: layout !== "in-place",
  });
  const fills = useInboxFillsWindow();
  // Back to the row: the one the pane reads, else the list's first.
  const leaveSearch = () =>
    (pane.selectedRow() ?? listRef.current?.querySelector<HTMLElement>(ROW_FOCUS))?.focus();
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
      {/* Hidden while the part draws nothing, so no empty gutter sits above the list. Its
            mark is `display: contents`, so the part's own margin goes. */}
      <div className="p-3 [&:not(:has(>[data-upstream-view]>*))]:hidden [&>[data-upstream-view]>*]:m-0">
        <CredentialRequestsSection credentials={requests} />
      </div>
      <InboxListBoundary
        empty={
          empty === undefined ? null : (
            <EmptyState
              action={
                empty.clearsFilters ? (
                  <CommandButton commandId="inbox-bar.clear-filters" size="sm" />
                ) : undefined
              }
              description={empty.sentence}
              icon={<InboxIcon />}
              title={empty.title}
            />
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
    </div>
  );
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <InboxRowKeys
        beside={paneShown}
        listRef={listRef}
        onWriteLive={pane.onRowWrite}
        open={pane.open}
        paneRef={paneRef}
        rows={ready?.rows ?? []}
        subject={pane.subject}
      />
      {layout === "in-place" ? null : (
        <>
          {/* On a phone the tabs fill the header's row, so the box wraps to a line of its own. */}
          <ViewHeader
            controls={bar.controls}
            end={<InboxSearch address={address} onLeave={leaveSearch} />}
            endWraps
            tabs={TABS}
            title="Inbox"
          />
          {bar.chips}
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
        {rowLeft || left !== undefined ? "This item left your Inbox." : null}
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
