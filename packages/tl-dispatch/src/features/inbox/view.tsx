import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@legion/ui/components/sheet";
import { headerBarClass, headerEndClass } from "@legion/ui/lib/header-styles";
import { cn } from "@legion/ui/lib/utils";
import { InboxIcon, XIcon } from "lucide-react";
import { type ComponentType, type ReactNode, useRef } from "react";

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
import { type InboxListRow, useReadingPaneSelection, useSnoozing } from "@/data/inbox/selection";
import { useSession } from "@/data/session";
import { useInboxAddress } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ViewHeader } from "@/parts/view-header";
import { READING_PANE_QUERY, useMediaQuery } from "@/upstream/shell";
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
 * a click opens: beside the list from 1280 px, else in a 480 px peek over it, which fills the
 * screen below 480 px. The Dismissed view comes next. The pane has no Dismiss on a thread and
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
  const paneShown = useMediaQuery(READING_PANE_QUERY);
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
  // The row the pane or the peek shows; the peek keeps its last one while it fades out.
  const shown = useRef(pane.subject);
  if (pane.subject !== undefined) shown.current = pane.subject;
  const reading =
    shown.current === undefined ? null : (
      <ReadingPane
        onAnswered={pane.onAnswered}
        onAssignWrite={pane.onAssignWrite}
        onSnoozeLive={onSnoozeLive}
        row={shown.current}
        viewer={viewer}
      />
    );
  const beside = paneShown && pane.subject !== undefined;
  // The peek opens with the focus on itself, not on the pane head's first link.
  const peek = useRef<HTMLDivElement>(null);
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
    // From 1280 px the page owns its scroller (route.tsx): the list scrolls, the header stays.
    <div className="min-h-0 xl:scroll-pt-list-row-1 xl:overflow-y-auto" ref={listRef}>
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
                paneShown
                  ? {
                      step: pane.step,
                      selectedRow: pane.selectedRow,
                      region: paneRef,
                      // The pane head's Open page, which upstream's `o` follows.
                      openLink: () =>
                        paneRef.current?.querySelector<HTMLElement>("[data-inbox-owner]") ?? null,
                    }
                  : undefined
              }
              selection={pane}
            />
          ) : null}
        </InboxListBoundary>
      )}
    </div>
  );
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader tabs={TABS} title="Inbox" />
      {/* One grid whether the pane shows or not, so the list column is never drawn anew. The pane
          holds 60 % of the width, upstream's first share; its divider comes with the split view. */}
      <div
        className={cn(
          "grid min-h-0 flex-1 xl:grid-rows-[minmax(0,1fr)]",
          beside ? "grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : "grid-cols-[minmax(0,1fr)]"
        )}
      >
        {listColumn}
        {beside ? (
          <aside
            aria-label="Reading pane"
            className="min-h-0 min-w-0 overflow-y-auto border-l border-border p-3"
            ref={paneRef}
          >
            {reading}
          </aside>
        ) : null}
      </div>
      {paneShown ? null : (
        <Sheet
          onOpenChange={(next) => {
            if (!next) pane.close();
          }}
          open={pane.subject !== undefined}
        >
          <SheetContent
            className="w-full max-w-120 gap-0 sm:max-w-120"
            initialFocus={peek}
            ref={peek}
            showCloseButton={false}
          >
            {/* The page header's 44 px bar, which stays in view while the row scrolls under it. */}
            <div className={headerBarClass} data-inbox-peek="">
              <SheetTitle className="sr-only">Reading pane</SheetTitle>
              <div className={headerEndClass}>
                <SheetClose
                  render={
                    <Button aria-label="Back to the Inbox list" size="icon-sm" variant="ghost" />
                  }
                >
                  <XIcon aria-hidden="true" />
                </SheetClose>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3" data-inbox-peek="">
              {reading}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}
