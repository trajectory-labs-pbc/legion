import type { ReactNode } from "react";
import { lazyNamed } from "@/loading/lazy-named";
import { useDocumentTitle } from "@/upstream/shell";
import { BlockedOnYou } from "@/upstream/views/inbox/parts";

// The view is its own chunk, so the entry holds only the page's frame.
const InboxView = lazyNamed(() => import("./view"), "InboxView");
const UPSTREAM_PARTS = { BlockedOnYou };

/** The Inbox. */
export function InboxPage(): ReactNode {
  useDocumentTitle("Inbox · Dispatch");
  return <InboxView parts={UPSTREAM_PARTS} />;
}
