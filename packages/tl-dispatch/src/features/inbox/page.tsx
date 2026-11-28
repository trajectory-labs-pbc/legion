import type { ReactNode } from "react";
import { lazyNamed } from "@/loading/lazy-named";
import { useAddress } from "@/navigation/hooks";
import { Redirect } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useDocumentTitle } from "@/upstream/shell";
import { BlockedOnYou } from "@/upstream/views/inbox/parts";

// The view is its own chunk, so the entry holds only the page's frame.
const InboxView = lazyNamed(() => import("./view"), "InboxView");
const UPSTREAM_PARTS = { BlockedOnYou };

/** The Inbox. An old credential-request address lands on the Inbox's own, as upstream's does. */
export function InboxPage(): ReactNode {
  useDocumentTitle("Inbox · Dispatch");
  const { pathname } = useAddress();
  if (pathname !== routes.inbox.home.path) return <Redirect page={routes.inbox.home} />;
  return <InboxView parts={UPSTREAM_PARTS} />;
}
