import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { headerBarClass, headerEndClass } from "@legion/ui/lib/header-styles";
import { cn } from "@legion/ui/lib/utils";
import { ChevronLeftIcon, InboxIcon } from "lucide-react";
import { type ComponentType, type ReactNode, useLayoutEffect, useRef } from "react";

import { CommandButton } from "@/commands/command-button";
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
  type InboxListRow,
  SPLIT_VIEW_QUERY,
  useReadingPaneSelection,
  useSnoozing,
} from "@/data/inbox/selection";
import { useSession } from "@/data/session";
import { useInboxAddress } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ViewHeader } from "@/parts/view-header";
import { useInboxFillsViewport, useMediaQuery } from "@/upstream/shell";
import { emptyList } from "./empty-list";
import { InboxGroups, useInboxBands } from "./list";
import { InboxListBoundary } from "./list-states";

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
 * a click opens: beside the list from 1024 px, else in the list's place, under a way back to the
 * list. The Dismissed view comes next. The pane has no Dismiss on a thread and
 * registers no hand-on with the list yet: the page gives upstream's `RowDismissContext` and
 * `AskHandOnLiveContext` with the parts that need them.
 */
export function InboxView({
  parts: { CredentialRequestsSection, BlockedOnYou, ReadingPane },
}: {
  parts: UpstreamInboxParts;
}): ReactNode {
  const address = useInboxAddress();
  const list = useInboxList(address);
  const asks = useInboxAsks();
  const requests = credentialRequestsOf(useCredentialRequests());
  const session = useSession();
  const ready = list.state === "ready" && address.show !== "dismissed" ? list.data : undefined;
  const [snoozing, onSnoozeLive] = useSnoozing();
  const bands = useInboxBands(ready, address.group, snoozing);
  const listRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLElement>(null);
  const paneShown = useMediaQuery(SPLIT_VIEW_QUERY);
  const pane = useReadingPaneSelection({
    address,
    candidates: ready?.candidates ?? [],
    groups: bands.bands,
    now: ready?.now ?? 0,
    listRef,
    paneShown,
    rowsReady: ready !== undefined,
    snoozing,
    openFoldedBand: bands.openFoldedBand,
  });
  const viewer = session.state === "ready" ? session.data.login : undefined;
  const reading =
    pane.subject === undefined ? null : (
      <ReadingPane
        onAnswered={pane.onAnswered}
        onAssignWrite={pane.onAssignWrite}
        onSnoozeLive={onSnoozeLive}
        row={pane.subject}
        viewer={viewer}
      />
    );
  const beside = paneShown && pane.subject !== undefined;
  // Below 1024 px the open row takes the place of the list and its header.
  const inPlace = !paneShown && pane.subject !== undefined;
  // The window is filled as the shell fills it (use-shell-layout.ts), so the list scrolls in itself.
  const opened = useInboxFillsViewport();
  const fills = paneShown || opened;
  const scroller = useRef<HTMLDivElement>(null);
  // Set by the reader's own pick below 1024 px, so the row's scroller takes the focus once drawn.
  const landing = useRef(false);
  const open = (id: string) => {
    landing.current = !paneShown;
    pane.open(id);
  };
  // The opened row hides the list. The reader's pick, or a focus the hidden list or a control that
  // went away leaves on the page's body, lands on the row's scroller, where the keys scroll it; a
  // focus the reader put elsewhere stays. Each row starts at its top.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!inPlace || box === null) return;
    box.scrollTop = 0;
    const active = document.activeElement;
    if (
      landing.current ||
      active === null ||
      active === document.body ||
      listRef.current?.contains(active) === true
    ) {
      box.focus({ preventScroll: true });
    }
    landing.current = false;
  }, [inPlace, pane.selectedId]);
  // Escape inside the row first takes the focus to its scroller, as upstream's view does, so a text
  // box or a picked option keeps what the reader did there; from the scroller it brings the list
  // back.
  const leave = () => {
    const box = scroller.current;
    const active = document.activeElement;
    if (box !== null && active !== null && active !== box && box.contains(active)) {
      box.focus();
      return;
    }
    pane.close();
  };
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
      hidden={inPlace}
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
              pane={
                paneShown || inPlace
                  ? {
                      step: pane.step,
                      selectedRow: pane.selectedRow,
                      region: paneRef,
                      // The pane head's Open page, which upstream's `o` follows.
                      openLink: () =>
                        paneRef.current?.querySelector<HTMLElement>("[data-inbox-owner]") ?? null,
                      close: inPlace ? leave : undefined,
                    }
                  : undefined
              }
              selection={{ selectedId: pane.selectedId, open }}
            />
          ) : null}
        </InboxListBoundary>
      )}
    </div>
  );
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {inPlace ? null : <ViewHeader tabs={TABS} title="Inbox" />}
      {/* One grid whether the pane shows or not, so the list column is never drawn anew. The pane
          holds 60 % of the width, upstream's first share; its divider comes with the split view. */}
      <div
        className={cn(
          "grid min-h-0 flex-1",
          fills && "grid-rows-[minmax(0,1fr)]",
          beside ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "grid-cols-[minmax(0,1fr)]"
        )}
      >
        {listColumn}
        {beside ? (
          <aside
            aria-label="Reading pane"
            className="min-h-0 min-w-0 overflow-y-auto border-l border-border p-3"
            data-inbox-pane=""
            ref={paneRef}
          >
            {reading}
          </aside>
        ) : null}
        {inPlace ? (
          // The row under the page header's 44 px bar: the way back to the list at its left, the
          // previous and next rows at its right. The bar stays while the row scrolls under it.
          <section
            aria-label="Reading pane"
            className="flex min-h-0 min-w-0 flex-col"
            data-inbox-pane=""
            ref={paneRef}
          >
            <div className={headerBarClass}>
              <Button
                aria-label="Back to the Inbox list"
                className="-ml-2"
                onClick={pane.close}
                size="sm"
                variant="ghost"
              >
                <ChevronLeftIcon aria-hidden="true" data-icon="inline-start" />
                Inbox
              </Button>
              <div className={headerEndClass}>
                <CommandButton commandId="inbox.previous-row" size="icon-sm" />
                <CommandButton commandId="inbox.next-row" size="icon-sm" />
              </div>
            </div>
            <div
              className="min-h-0 flex-1 overflow-y-auto p-3 outline-hidden focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              ref={scroller}
              tabIndex={-1}
            >
              {reading}
            </div>
          </section>
        ) : null}
      </div>
    </section>
  );
}
