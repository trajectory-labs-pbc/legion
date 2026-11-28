import { BlockedOnYou as UpstreamBlockedOnYou } from "@upstream-dispatch/features/inbox/BlockedOnYou";

import { upstreamView } from "@/upstream/mark";

// Upstream's part of the Inbox that the fork's Inbox draws until it rebuilds it.
export const BlockedOnYou = upstreamView(UpstreamBlockedOnYou);
