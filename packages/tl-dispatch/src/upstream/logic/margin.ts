// Upstream's margin logic: the model its sheet draws (the reads, the threads in the document's
// order, the selection, the landing and the compose), and the column's widths.

// A thread's parts: the stack that aligns each card with its words, the thread's own items and
// the actions on them, its reply and edit sends with the drafts they keep, and its read mark.
export {
  type HeldSend,
  useHeldSend,
  useHeldSends,
  useHeldSendsUnder,
} from "@upstream-dispatch/features/conversation/held-sends";
export { passageItem } from "@upstream-dispatch/features/conversation/ReplyQuote";
export type { SaveCommentEdit } from "@upstream-dispatch/features/conversation/send-request";
export { useUnsentDrafts } from "@upstream-dispatch/features/conversation/unsent-drafts";
export { composerNameOf } from "@upstream-dispatch/features/conversation/useKeptDrafts";
export { useCardStack } from "@upstream-dispatch/features/margin/card-stack";
export type { MarginSheetModel } from "@upstream-dispatch/features/margin/MarginSheet";
export { marginReplySendKey } from "@upstream-dispatch/features/margin/margin-context";
export {
  clampMarginWidth,
  DEFAULT_MARGIN_WIDTH,
  MARGIN_WIDTH_STEP,
  MIN_MARGIN_WIDTH,
  maxMarginWidth,
} from "@upstream-dispatch/features/margin/margin-width";
export type { CommentActionFailure } from "@upstream-dispatch/features/margin/useCommentActionQueue";
export type { MarginTab } from "@upstream-dispatch/features/margin/useMarginItems";
export {
  composerOwner,
  type MarginItemAction,
  type MarginOwner,
  type MarkPlacement,
  type Thread,
  type ThreadComment,
  threadMarkId,
} from "@upstream-dispatch/features/margin/useMarginItems";
export { useMarginSheet } from "@upstream-dispatch/features/margin/useMarginSheet";
export {
  POST_MARK_WORDS,
  type PostDeletion,
  postDeletion,
} from "@upstream-dispatch/features/refs/post-marks";
export {
  buildIssuePath,
  buildProjectPath,
  buildReferencePath,
  itemRoute,
} from "@upstream-dispatch/features/refs/routes";
export { textSourceOf } from "@upstream-dispatch/features/refs/text-references";
export { threadLayout } from "@upstream-dispatch/features/threads/thread-layout";
export { useThreadOrder } from "@upstream-dispatch/features/threads/thread-order";
export { useMarkThreadRead } from "@upstream-dispatch/features/threads/useMarkThreadRead";
