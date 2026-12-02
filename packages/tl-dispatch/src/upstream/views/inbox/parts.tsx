import { CredentialRequestsSection as UpstreamCredentialRequestsSection } from "@upstream-dispatch/features/credentials/CredentialRequestsSection";
import { BlockedOnYou as UpstreamBlockedOnYou } from "@upstream-dispatch/features/inbox/BlockedOnYouLink";
import { ReadingPane as UpstreamReadingPane } from "@upstream-dispatch/features/inbox/ReadingPane";

import { upstreamView } from "@/upstream/mark";

// Upstream's parts of the Inbox that the new Inbox draws until it rebuilds them.
export const CredentialRequestsSection = upstreamView(UpstreamCredentialRequestsSection);
export const BlockedOnYou = upstreamView(UpstreamBlockedOnYou);
export const ReadingPane = upstreamView(UpstreamReadingPane);
