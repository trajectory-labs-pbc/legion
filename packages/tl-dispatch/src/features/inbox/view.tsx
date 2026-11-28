import { EmptyState } from "@legion/ui/blocks/states";
import { InboxIcon } from "lucide-react";
import type { ComponentType, ReactNode } from "react";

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
import { useSession } from "@/data/session";
import { useInboxAddress } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { ViewHeader } from "@/parts/view-header";
import { emptyList } from "./empty-list";
import { InboxGroups } from "./list";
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
}

/**
 * The new Inbox, which the preview draws: the header, upstream's credential requests and its
 * Blocked on you, and the list of the address with its groups. The Dismissed view and the reading
 * pane come next.
 */
export function InboxView({
  parts: { CredentialRequestsSection, BlockedOnYou },
}: {
  parts: UpstreamInboxParts;
}): ReactNode {
  const address = useInboxAddress();
  const list = useInboxList(address);
  const asks = useInboxAsks();
  const requests = credentialRequestsOf(useCredentialRequests());
  const session = useSession();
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
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <ViewHeader tabs={TABS} title="Inbox" />
      {/* From 1280 px the page owns its scroller (route.tsx): the list scrolls, the header stays. */}
      <div className="min-h-0 flex-1 xl:overflow-y-auto">
        {/* Hidden while neither part draws anything, so no empty gutter sits above the list. The
            gap spaces them, not their own margins: their marks are `display: contents`. */}
        <div className="flex flex-col gap-3 p-3 [&:not(:has(>[data-upstream-view]>*))]:hidden [&>[data-upstream-view]>*]:m-0">
          <CredentialRequestsSection credentials={requests} />
          {address.agent === undefined && address.show !== "dismissed" ? (
            <BlockedOnYou
              asks={asks.state === "ready" ? asks.data : []}
              credentialRequests={requests.requests}
              viewer={session.state === "ready" ? session.data.login : undefined}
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
              <InboxGroups grouping={address.group} list={list.data} />
            ) : null}
          </InboxListBoundary>
        )}
      </div>
    </section>
  );
}
