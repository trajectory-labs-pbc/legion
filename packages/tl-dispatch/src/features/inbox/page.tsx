import { Button } from "@legion/ui/components/button";
import { SurfaceTitle } from "@legion/ui/components/heading";
import type { ReactNode } from "react";
import { lazyNamed } from "@/loading/lazy-named";
import { KeepInboxGroup } from "@/navigation/keep-inbox-group";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { Flagged } from "@/parts/flags";
import {
  PHONE_VIEWPORT_QUERY,
  useDocumentTitle,
  useInboxFillsViewport,
  useMediaQuery,
} from "@/upstream/shell";
import { Inbox } from "@/upstream/views/inbox/inbox";
import { BlockedOnYou, CredentialRequestsSection, ReadingPane } from "@/upstream/views/inbox/parts";

// Only a reader who turned the flag on loads the new Inbox's code.
const InboxView = lazyNamed(() => import("./view"), "InboxView");
// Upstream's Inbox loads these before first paint already, so they cost the new one nothing.
const UPSTREAM_PARTS = { BlockedOnYou, CredentialRequestsSection, ReadingPane };

/** Upstream's whole Inbox under today's header, for each person who has not turned on the flag. */
function UpstreamInboxPage(): ReactNode {
  // From 1280 px, and below it while a row the reader opened is read in place of the list.
  const fillsViewport = useInboxFillsViewport();
  const phone = useMediaQuery(PHONE_VIEWPORT_QUERY);
  return (
    // The Inbox's layout gives main no padding (route.tsx), so upstream's page keeps its own.
    // Upstream's phone bar takes no inset above it, and 20 px at its sides.
    <section
      className={
        fillsViewport
          ? "flex min-h-0 flex-1 flex-col p-6 has-[[data-inbox-phone-bar]]:px-5 has-[[data-inbox-phone-bar]]:pt-0 has-[[data-inbox-phone-bar]]:pb-3"
          : "px-6 pt-6 has-[[data-inbox-phone-bar]]:px-5 has-[[data-inbox-phone-bar]]:pt-0"
      }
    >
      {/* On a phone upstream's Inbox draws its own bar, which names the page and holds the link. */}
      {phone ? null : (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <SurfaceTitle size="page">Inbox</SurfaceTitle>
          <Button render={<PageLink page={routes.inbox.answers} />} size="sm" variant="link">
            Answered by you
          </Button>
        </div>
      )}
      <Inbox />
    </section>
  );
}

/** The Inbox: the new one while this browser's New Inbox flag is on, else upstream's (R16). */
export function InboxPage(): ReactNode {
  useDocumentTitle("Inbox · Dispatch");
  return (
    <Flagged fallback={<UpstreamInboxPage />} flag="new-inbox">
      <KeepInboxGroup>
        <InboxView parts={UPSTREAM_PARTS} />
      </KeepInboxGroup>
    </Flagged>
  );
}
