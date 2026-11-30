// The parts of upstream's margin the fork's column still mounts, each until the fork draws it:
// the composer and its kept drafts, the Comments tab's asks, threads and decisions, and Pinned.
import {
  CommentsTab as UpstreamCommentsTab,
  MarginComposerSlot as UpstreamMarginComposerSlot,
  MarginKeptDrafts as UpstreamMarginKeptDrafts,
} from "@upstream-dispatch/features/margin/CommentsTab";
import { PinnedTab as UpstreamPinnedTab } from "@upstream-dispatch/features/margin/PinnedTab";

import { upstreamView } from "@/upstream/mark";

export const CommentsTab = upstreamView(UpstreamCommentsTab);
export const MarginComposerSlot = upstreamView(UpstreamMarginComposerSlot);
export const MarginKeptDrafts = upstreamView(UpstreamMarginKeptDrafts);
export const PinnedTab = upstreamView(UpstreamPinnedTab);
