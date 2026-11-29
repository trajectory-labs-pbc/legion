import type { ReactNode } from "react";
import { lazyNamed } from "@/loading/lazy-named";
import { useAddress } from "@/navigation/hooks";
import { Redirect } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { useDocumentTitle } from "@/upstream/shell";

// The view is its own chunk, so the entry holds only the page's frame.
const InboxView = lazyNamed(() => import("./view"), "InboxView");

/** The Inbox. An old credential-request address lands on the Inbox's own, as upstream's does. */
export function InboxPage(): ReactNode {
  useDocumentTitle("Inbox · Dispatch");
  const { pathname } = useAddress();
  if (pathname !== routes.inbox.home.path) return <Redirect page={routes.inbox.home} />;
  return <InboxView />;
}
