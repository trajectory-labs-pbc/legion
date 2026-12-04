import { EmptyState } from "@legion/ui/blocks/states";
import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { type ComponentType, type ReactNode, useRef, useState } from "react";
import { CommandButton } from "@/commands/command-button";
import { InboxIcon } from "@/commands/icons";
import { useNextPress } from "@/commands/use-next-press";
import { useInboxBulk } from "@/data/inbox/bulk";
import { credentialsHoldEmptyList } from "@/data/inbox/empty-list";
import { useInboxList } from "@/data/inbox/list";
import {
  type CredentialPendingRow,
  type CredentialRequests,
  credentialRequestsOf,
  type InboxRow,
  useCredentialRequests,
  useInboxAsks,
} from "@/data/inbox/reads";
import {
  INBOX_PANE_PARTS,
  type InboxListRow,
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
import { usePageToasts } from "@/parts/toasts";
import { ViewHeader } from "@/parts/view-header";
import { useMediaQuery } from "@/upstream/shell";
import { useInboxBar } from "./bar";
import { emptyList } from "./empty-list";
import { InPlaceReading } from "./in-place";
import { InboxGroups, useInboxBands } from "./list";
import { InboxListBoundary, useHeldInboxList } from "./list-states";
import { InboxRowKeys, rowWriteToast } from "./row-keys";
import { InboxSearch } from "./search";
import { InboxSelectionBar } from "./selection-bar";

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
  // The asks the bulk snooze has out, which the pane waits for, as upstream's does.
  const [bulkSnoozing, onBulkSnoozeLive] = useSnoozing();
  const bands = useInboxBands(ready, address.group, snoozing);
  const listRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const paneShown = useMediaQuery(SPLIT_VIEW_QUERY);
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
    bulkSnoozing: bulkSnoozing.size,
    onSnoozeLive,
    // Not for a row that only left this list's filter, which is still in the Inbox.
    onOpenRowLeft: (id) => {
      if (list.state === "ready" && !list.data.inInbox(id)) setRowLeft(true);
    },
    openFoldedBand: bands.openFoldedBand,
  });
  const raise = usePageToasts();
  const drawnOrder = bands.bands.flatMap((band) => band.drawn.map(rowId));
  const bulk = useInboxBulk({
    rows: ready?.rows ?? [],
    candidates: ready?.candidates ?? [],
    drawnIds: new Set(drawnOrder),
    onEnd: (end) => raise(rowWriteToast(end)),
    onLive: pane.onRowWrite,
    onSnoozeLive: (askId, live) => {
      onBulkSnoozeLive(askId, live);
      pane.onSnoozeLive(askId, live);
    },
  });
  const pickerRef = useRef<HTMLButtonElement>(null);
  // The row the bulk picker took the focus from, so Escape goes back to it (INB-121); null when
  // it came from elsewhere.
  const pickerOrigin = useRef<Element | null>(null);
  const fromRow = (from: Element | null) =>
    listRef.current?.contains(from) === true ? from : null;
  const openPicker = () => {
    pickerOrigin.current = fromRow(document.activeElement);
    pickerRef.current?.focus();
  };
  const levelOut = bulk.barShown
    ? {
        // From the picker back to the row `h` came from, else the list's first row; with no row
        // focused, the selection clears (INB-122).
        when: () => !document.activeElement?.matches(ROW_FOCUS),
        run: () => {
          if (document.activeElement !== pickerRef.current) {
            bulk.clear();
            return;
          }
          const origin = pickerOrigin.current;
          const back =
            origin instanceof HTMLElement && listRef.current?.contains(origin) === true
              ? origin
              : listRef.current?.querySelector<HTMLElement>(ROW_FOCUS);
          back?.focus();
        },
      }
    : undefined;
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
    <div className={cn("flex min-h-0 flex-col", fills && "h-full")} hidden={layout === "in-place"}>
      <div
        className={cn(
          "min-h-0",
          fills && "flex-1 scroll-pt-list-row-1 overflow-y-auto",
          // The last row scrolls above the selection bar (R6).
          bulk.barShown && "pb-11"
        )}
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
                levelOut={levelOut}
                list={list.data}
                marks={bulk}
                pane={listPane}
                selection={pane}
              />
            ) : null}
          </InboxListBoundary>
        )}
      </div>
      {/* Over the list's bottom padding, and at the window's foot where the page scrolls. */}
      {bulk.barShown ? (
        <div className="sticky bottom-0 -mt-11 h-11">
          <InboxSelectionBar
            bulk={bulk}
            // Only a row's: the picker's own menu gives the focus back as it closes.
            // From a row by Tab; a press comes from no row, and the picker's own menu keeps it.
            onPickerFocus={(from) => {
              pickerOrigin.current = fromRow(from) ?? pickerOrigin.current;
            }}
            onPickerPress={() => {
              pickerOrigin.current = null;
            }}
            pickerRef={pickerRef}
          />
        </div>
      ) : null}
    </div>
  );
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <InboxRowKeys
        beside={paneShown}
        listRef={listRef}
        bulk={bulk}
        drawnOrder={drawnOrder}
        onSnoozeLive={pane.onSnoozeLive}
        onWriteLive={pane.onRowWrite}
        open={pane.open}
        openPicker={openPicker}
        paneRef={paneRef}
        rows={ready?.rows ?? []}
        step={pane.step}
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
        {rowLeft ? "This item left your Inbox." : null}
      </Text>
      {/* A bulk dismiss's refusal, upstream's line above the list (R14); a row's goes to a toast. */}
      {bulk.dismissRefusal === undefined ? null : (
        <Text
          className="px-3 pt-3 text-danger"
          data-inbox-dismiss-refused=""
          render={<p />}
          role="alert"
        >
          {bulk.dismissRefusal}
        </Text>
      )}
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
