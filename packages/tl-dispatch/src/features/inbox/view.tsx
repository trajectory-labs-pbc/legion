import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { headerBarClass } from "@legion/ui/lib/header-styles";
import { cn } from "@legion/ui/lib/utils";
import { ChevronLeftIcon, InboxIcon } from "lucide-react";
import { type ComponentType, type ReactNode, useLayoutEffect, useRef } from "react";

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
import { useMediaQuery } from "@/upstream/shell";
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
  // That hides the row that had the focus, so the row's view takes it, as each row it moves to.
  useLayoutEffect(() => {
    if (inPlace) paneRef.current?.focus({ preventScroll: true });
  }, [inPlace, pane.selectedId]);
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
    // From 1024 px the page owns its scroller (route.tsx): the list scrolls, the header stays.
    // Below, the list stays drawn while a row is read in its place, so Back finds it as it was.
    <div
      className="min-h-0 lg:scroll-pt-list-row-1 lg:overflow-y-auto"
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
                      close: inPlace ? pane.close : undefined,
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
      {inPlace ? null : <ViewHeader tabs={TABS} title="Inbox" />}
      {/* One grid whether the pane shows or not, so the list column is never drawn anew. The pane
          holds 60 % of the width, upstream's first share; its divider comes with the split view. */}
      <div
        className={cn(
          "grid min-h-0 flex-1",
          (paneShown || inPlace) && "grid-rows-[minmax(0,1fr)]",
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
        {inPlace ? (
          // The row under the page header's 44 px bar, which holds the way back to the list and
          // stays while the row scrolls under it. The focus rests on the view itself.
          <section
            aria-label="Reading pane"
            className="flex min-h-0 min-w-0 flex-col outline-hidden"
            data-inbox-item=""
            ref={paneRef}
            tabIndex={-1}
          >
            <div className={headerBarClass}>
              <Button
                aria-label="Back to the Inbox list"
                className="-ml-2"
                onClick={pane.close}
                size="sm"
                variant="ghost"
              >
                <ChevronLeftIcon aria-hidden="true" />
                Inbox
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">{reading}</div>
          </section>
        ) : null}
      </div>
    </section>
  );
}
