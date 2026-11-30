// The parts of upstream's margin the fork's column still mounts, each until the fork draws it:
// the composer, its kept drafts and the notices over a kept reply, the ask cards, the decisions,
// a reply's quote, and Pinned.
import { KeptReplyToDeleted as UpstreamKeptReplyToDeleted } from "@upstream-dispatch/features/conversation/KeptDraftOffers";
import { KeptReply as UpstreamKeptReply } from "@upstream-dispatch/features/conversation/KeptReply";
import { MentionComposer as UpstreamMentionComposer } from "@upstream-dispatch/features/conversation/MentionComposer";
import { ReplyQuote as UpstreamReplyQuote } from "@upstream-dispatch/features/conversation/ReplyQuote";
import {
  MarginAskCard as UpstreamMarginAskCard,
  MarginComposerSlot as UpstreamMarginComposerSlot,
  MarginKeptDrafts as UpstreamMarginKeptDrafts,
} from "@upstream-dispatch/features/margin/CommentsTab";
import { DecisionList as UpstreamDecisionList } from "@upstream-dispatch/features/margin/DecisionCard";
import { PinnedTab as UpstreamPinnedTab } from "@upstream-dispatch/features/margin/PinnedTab";
import { ReferenceHostIs as UpstreamReferenceHostIs } from "@upstream-dispatch/features/refs/reference-host";

import { upstreamView } from "@/upstream/mark";

export const DecisionList = upstreamView(UpstreamDecisionList);
export const KeptReply = upstreamView(UpstreamKeptReply);
export const KeptReplyToDeleted = upstreamView(UpstreamKeptReplyToDeleted);
export const MarginAskCard = upstreamView(UpstreamMarginAskCard);
export const MarginComposerSlot = upstreamView(UpstreamMarginComposerSlot);
export const MarginKeptDrafts = upstreamView(UpstreamMarginKeptDrafts);
export const MentionComposer = upstreamView(UpstreamMentionComposer);
export const PinnedTab = upstreamView(UpstreamPinnedTab);
export const ReferenceHostIs = upstreamView(UpstreamReferenceHostIs);
export const ReplyQuote = upstreamView(UpstreamReplyQuote);
