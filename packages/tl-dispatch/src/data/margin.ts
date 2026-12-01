// The margin's model, read through upstream's logic: what its column draws and the widths it takes.
import { hashKey, type MutationKey } from "@tanstack/react-query";

import type { Ask } from "@/upstream/contract";
import {
  buildIssuePath,
  buildProjectPath,
  buildReferencePath,
  itemRoute,
  type MarginItemAction,
  type MarginOwner,
  type MarkPlacement,
  postDeletion,
  type Thread,
  type ThreadComment,
  useHeldSend,
  useUnsentDrafts,
} from "@/upstream/logic/margin";

export {
  buildIssuePath,
  buildProjectPath,
  type CommentActionFailure,
  clampMarginWidth,
  composerNameOf,
  composerOwner,
  DEFAULT_MARGIN_WIDTH,
  itemRoute,
  MARGIN_WIDTH_STEP,
  type MarginItemAction,
  type MarginOwner,
  type MarginSheetModel,
  type MarginTab,
  type MarkPlacement,
  MIN_MARGIN_WIDTH,
  marginReplySendKey,
  maxMarginWidth,
  POST_MARK_WORDS,
  type PostDeletion,
  passageItem,
  postDeletion,
  type SaveCommentEdit,
  type Thread,
  type ThreadComment,
  textSourceOf,
  threadLayout,
  threadMarkId,
  useCardStack,
  useHeldSend,
  useHeldSends,
  useHeldSendsUnder,
  useMarginSheet,
  useMarkThreadRead,
  useThreadOrder,
  useUnsentDrafts,
} from "@/upstream/logic/margin";

/** Where a mark stands in its document, as the document reports it to the margin. */
interface Placed {
  readonly pos: number;
}

/**
 * The open asks in the document's order: by where each one's mark stands, then the asks whose
 * mark the document has not placed, in the order they came.
 */
export function asksInOrder(
  asks: readonly Ask[],
  placements: ReadonlyMap<string, Placed>
): readonly Ask[] {
  const at = (ask: Ask) => {
    const mark = ask.anchor?.mark_id;
    return mark === undefined ? undefined : placements.get(mark)?.pos;
  };
  return asks
    .map((ask, index) => ({ ask, index, pos: at(ask) }))
    .sort((a, b) => {
      if (a.pos !== undefined && b.pos !== undefined && a.pos !== b.pos) return a.pos - b.pos;
      if (a.pos === undefined && b.pos !== undefined) return 1;
      if (a.pos !== undefined && b.pos === undefined) return -1;
      return a.index - b.index;
    })
    .map(({ ask }) => ask);
}

/**
 * The ask one step from `current` in `order`, going round at either end: the first (or the last,
 * going back) when `current` is none of them.
 */
export function stepAsk(
  order: readonly Ask[],
  current: string | undefined,
  step: 1 | -1
): Ask | undefined {
  if (order.length === 0) return undefined;
  const at = order.findIndex((ask) => ask.id === current);
  if (at === -1) return order.at(step === 1 ? 0 : -1);
  return order.at((at + step) % order.length);
}

/** The send of an edit of comment `id`: upstream's name, so an edit the issue's Conversation holds
 *  is the same edit here. */
export const commentEditSendKey = (id: string): MutationKey => ["comment-edit", id];
/** The name a send goes under: a reply's, an edit's. */
export type SendKey = MutationKey;

/** Whether a thread keeps a reply the reader left: typed and not sent, or refused. */
export function useReplyKept(key: SendKey): boolean {
  const held = useHeldSend(key);
  const unsent = useUnsentDrafts().useKept(hashKey(key));
  return held?.status === "refused" || unsent;
}

/** The name every comment edit's send sits beneath. */
export const COMMENT_EDIT_SENDS: MutationKey = ["comment-edit"];

/** What resolving a thread does now: resolve it, reopen it, or nothing. A closed issue takes
 *  neither, a suggestion still to decide is closed by Accept or Reject, and a decided one that is
 *  resolved stays so. */
export function resolveActionOf(
  thread: Thread,
  isClosed: boolean
): Extract<MarginItemAction, "resolve" | "reopen"> | undefined {
  const root = thread.root.comment;
  const suggestion = root.suggestion;
  if (isClosed) return undefined;
  if (suggestion !== null && suggestion.accepted !== null) {
    return thread.resolved ? undefined : "resolve";
  }
  if (suggestion !== null && !thread.resolved && root.anchor?.orphaned !== true) return undefined;
  return thread.resolved ? "reopen" : "resolve";
}

/** Whether the reader may edit `comment` now: their own, standing, on an open issue, while no
 *  edit in the margin is saving. */
export function canEditPost(
  comment: ThreadComment,
  reader: { login: string; isClosed: boolean; savingCommentEditId: string | undefined }
): boolean {
  return (
    reader.savingCommentEditId === undefined &&
    !reader.isClosed &&
    postDeletion(comment) === null &&
    comment.author.kind === "user" &&
    comment.author.id === reader.login
  );
}

/** The address of `comment`'s own page, whole, for a copied link: on its issue, or on its
 *  document when it has no issue. */
export function commentLink(comment: ThreadComment, owner: MarginOwner): string | undefined {
  const route = itemRoute("comment", comment, owner.kind === "document" ? owner : undefined);
  if (route === undefined) return undefined;
  return new URL(buildReferencePath(route), window.location.origin).href;
}

/** A thread that stands beside the document: its words are marked, or its block is still there. */
export function isAnchoredThread(thread: Thread): boolean {
  return (
    thread.anchor !== null &&
    (!thread.anchor.orphaned || typeof thread.anchor.block_id === "string")
  );
}

/** Where the document placed a thread's words, or its block's for words that are gone. */
export function threadPlacement(
  thread: Thread,
  marks: ReadonlyMap<string, MarkPlacement>,
  blocks: ReadonlyMap<string, MarkPlacement>
): MarkPlacement | undefined {
  const anchor = thread.anchor;
  if (anchor === null) return undefined;
  if (!anchor.orphaned) return marks.get(anchor.mark_id);
  return typeof anchor.block_id === "string" ? blocks.get(anchor.block_id) : undefined;
}

/** The document as it read when `comment` was written, naming the comment: what "View original
 *  text" opens for a comment whose words have changed since. */
export function originalTextPath(
  comment: ThreadComment,
  owner: MarginOwner,
  artifactSlug: string
): string | undefined {
  const version = comment.anchor?.version;
  if (version === undefined) return undefined;
  const path =
    comment.issue_key !== null
      ? buildIssuePath({ key: comment.issue_key, kind: "artifact", slug: artifactSlug, version })
      : owner.kind === "document"
        ? buildProjectPath({ kind: "document", project: owner.project, slug: owner.slug, version })
        : undefined;
  return path === undefined ? undefined : `${path}&comment=${comment.id}`;
}
