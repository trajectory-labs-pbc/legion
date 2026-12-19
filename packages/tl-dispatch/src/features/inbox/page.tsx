import { SurfaceTitle } from "@legion/ui/ui/heading";
import type { ReactNode } from "react";
import { InboxAskWrites } from "@/data/inbox/ask-writes";
import { lazyNamed } from "@/loading/lazy-named";
import { useInboxAddress } from "@/navigation/hooks";
import { KeepInboxGroup } from "@/navigation/keep-inbox-group";
import { Flagged } from "@/parts/flags";
import {
  PHONE_VIEWPORT_QUERY,
  useDocumentTitle,
  useInboxFillsViewport,
  useMediaQuery,
} from "@/upstream/shell";
import { Inbox } from "@/upstream/views/inbox/inbox";
import { CredentialRequestsSection, ReadingPane } from "@/upstream/views/inbox/parts";

// Only a reader who turned the flag on loads the new Inbox's code.
const InboxView = lazyNamed(() => import("./view"), "InboxView");
// Upstream's Inbox loads these before first paint already, so they cost the new one nothing.
const UPSTREAM_PARTS = { CredentialRequestsSection, ReadingPane };

/** Upstream's whole Inbox under today's header, for each person who has not turned on the flag. */
function UpstreamInboxPage(): ReactNode {
  // From 1280 px, and below it while a row the reader opened is read in place of the list.
  const fillsViewport = useInboxFillsViewport();
  const phone = useMediaQuery(PHONE_VIEWPORT_QUERY);
  return (
    // The Inbox's layout gives main no padding (route.tsx), so upstream's page keeps its own.
    // Upstream's phone bar takes no inset above it, and 20 px at its sides.
    <section
      className={`has-[[data-inbox-phone-bar]]:px-5 has-[[data-inbox-phone-bar]]:pt-0 ${
        fillsViewport
          ? "flex min-h-0 flex-1 flex-col p-6 has-[[data-inbox-phone-bar]]:pb-3"
          : "px-6 pt-6"
      }`}
    >
      {/* On a phone upstream's Inbox draws its own bar, which names the page. */}
      {phone ? null : (
        <SurfaceTitle className="mb-4" size="page">
          Inbox
        </SurfaceTitle>
      )}
      <Inbox />
    </section>
  );
}

/** The Inbox: the new one while this browser's New Inbox flag is on, else upstream's (R16).
 *  Done is upstream's in both. */
export function InboxPage(): ReactNode {
  useDocumentTitle("Inbox · Dispatch");
  const done = useInboxAddress().show === "done";
  return done ? (
    <UpstreamInboxPage />
  ) : (
    <Flagged fallback={<UpstreamInboxPage />} flag="new-inbox">
      <KeepInboxGroup>
        <InboxAskWrites>
          <InboxView parts={UPSTREAM_PARTS} />
        </InboxAskWrites>
      </KeepInboxGroup>
    </Flagged>
  );
}
