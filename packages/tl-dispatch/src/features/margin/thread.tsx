import { FailureNotice } from "@legion/ui/blocks/failure-notice";
import {
  ThreadActions,
  ThreadByline,
  ThreadItem,
  ThreadNotice,
  ThreadPost,
  ThreadQuote,
} from "@legion/ui/blocks/thread";
import { Badge } from "@legion/ui/components/badge";
import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { Text } from "@legion/ui/components/text";
import { TextChange } from "@legion/ui/components/text-change";
import { Time } from "@legion/ui/components/time";
import { cn } from "@legion/ui/lib/utils";
import {
  AtSignIcon,
  CheckIcon,
  EllipsisIcon,
  LinkIcon,
  PencilIcon,
  RotateCcwIcon,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import {
  COMMENT_EDIT_SENDS,
  type CommentActionFailure,
  canEditPost,
  commentEditSendKey,
  commentLink,
  composerNameOf,
  composerOwner,
  itemRoute,
  type MarginItemAction,
  type MarginOwner,
  originalTextPath,
  POST_MARK_WORDS,
  type PostDeletion,
  passageItem,
  postDeletion,
  resolveActionOf,
  type SaveCommentEdit,
  type SendKey,
  type ThreadComment,
  type Thread as ThreadModel,
  textSourceOf,
  threadLayout,
  useHeldSend,
  useHeldSends,
  useHeldSendsUnder,
  useMarkThreadRead,
  useReplyKept,
  useThreadOrder,
  useUnsentDrafts,
} from "@/data/margin";
import { useNavigateHref } from "@/navigation/hooks";
import { referenceOf } from "@/navigation/references";
import { ActorRef } from "@/parts/refs";
import { useNotices } from "@/stores/notices";
import { ForkView } from "@/upstream/mark";
import { useMargin } from "@/upstream/shell";
import {
  KeptReply,
  KeptReplyToDeleted,
  MentionComposer,
  ReferenceHostIs,
  ReplyQuote,
} from "@/upstream/widgets/margin-parts";
import { MarkdownBody, MarkdownPreview } from "@/upstream/widgets/markdown-body";

/** What a suggestion's root says when its author wrote nothing beside the change. */
const DEFAULT_SUGGESTION_NOTE = "Suggested replacement.";

type Suggestion = NonNullable<ThreadComment["suggestion"]>;

export interface ThreadProps {
  thread: ThreadModel;
  owner: MarginOwner;
  /** The document's slug, which a link to its earlier text names. */
  artifactSlug: string;
  now: Date;
  expanded: boolean;
  selected: boolean;
  hovered: boolean;
  isClosed: boolean;
  viewerLogin: string;
  /** This thread's action is saving, or waits behind another's. Its buttons stay pressable: the
   *  margin queues each press. */
  pendingAction: boolean;
  actionFailure: CommentActionFailure | undefined;
  /** The comment whose editor is open, and the one whose edit is saving, in the whole margin. */
  editingCommentId: string | undefined;
  savingCommentEditId: string | undefined;
  onEditingChange(id: string | undefined): void;
  onAction(id: string, action: MarginItemAction): void;
  onEdit: SaveCommentEdit;
  onRetryAction(): void;
  onSelect(): void;
  onToggle(): void;
  replyMutationKey: SendKey;
}

/**
 * One thread in the margin: a quiet block, no card, that the selected and the hovered thread
 * fill. Collapsed it reads as its words, a two-line preview and its replies' count; open it is the
 * root, its replies flat under it, and the reply box beside the newest message. A suggestion
 * shows its change with Accept and Reject either way.
 */
export function Thread(props: ThreadProps): ReactNode {
  const { thread, expanded, selected, hovered, pendingAction, actionFailure } = props;
  const { focusBlock } = useMargin();
  const root = thread.root.comment;
  const rootDeleted = postDeletion(root);
  const active = expanded || selected;
  const orphanBlock =
    thread.anchor?.orphaned === true && typeof thread.anchor.block_id === "string"
      ? thread.anchor.block_id
      : undefined;
  const pulseBlock = () => {
    if (orphanBlock !== undefined) focusBlock(orphanBlock);
  };
  return (
    <ThreadItem
      active={active || hovered}
      aria-busy={pendingAction || undefined}
      aria-current={active ? "true" : undefined}
      aria-expanded={expanded}
      data-anchor-block={thread.anchor?.block_id ?? undefined}
      data-hovered={hovered ? "true" : undefined}
      data-margin-item={thread.key}
      data-testid={`margin-comment-${thread.key}`}
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a, button, input, label, select, textarea") !== null
        ) {
          return;
        }
        pulseBlock();
        event.stopPropagation();
        props.onSelect();
      }}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) {
          return;
        }
        event.preventDefault();
        props.onSelect();
      }}
    >
      {decidableSuggestion(props) ? null : <ThreadToolbar {...props} />}
      <SuggestionHead {...props} />
      {expanded ? (
        <OpenThread {...props} />
      ) : (
        <button
          aria-expanded={false}
          className="block w-full text-left"
          onClick={() => {
            pulseBlock();
            props.onToggle();
          }}
          type="button"
        >
          <ClosedThread now={props.now} thread={thread} />
        </button>
      )}
      {expanded ? null : <KeptReplyLine {...props} />}
      {rootDeleted === null ? null : (
        <KeptReplyToDeleted
          actor={root.author}
          mutationKey={props.replyMutationKey}
          parentKind="comment"
        />
      )}
      {actionFailure === undefined ? null : (
        <div className="mt-2">
          <FailureNotice
            note={actionFailure.message}
            retry={actionFailure.retryable ? props.onRetryAction : undefined}
            retrying={pendingAction}
          />
        </div>
      )}
    </ThreadItem>
  );
}

/** A suggestion the reader can still accept or reject. The server refuses a decision on words
 *  that are gone (409 ANCHOR_ORPHANED): such a suggestion is closed with Resolve, as a comment is. */
function decidableSuggestion({ thread, isClosed }: ThreadProps): boolean {
  const root = thread.root.comment;
  return (
    !isClosed &&
    root.suggestion !== null &&
    root.suggestion.accepted === null &&
    !thread.resolved &&
    root.anchor?.orphaned !== true
  );
}

/** A suggestion's label, with Accept and Reject while it can still be decided, and then the
 *  thread's toolbar, which would cover them at the thread's corner. */
function SuggestionHead(props: ThreadProps): ReactNode {
  const { thread, onAction } = props;
  const root = thread.root.comment;
  if (root.suggestion === null) return null;
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <Badge variant="muted">Suggestion</Badge>
      {decidableSuggestion(props) ? (
        <span className="flex items-center gap-1">
          <Button
            aria-label="Accept suggestion"
            onClick={() => onAction(root.id, "accept")}
            size="xs"
            variant="outline"
          >
            Accept
          </Button>
          <Button
            aria-label="Reject suggestion"
            onClick={() => onAction(root.id, "reject")}
            size="xs"
            variant="ghost"
          >
            Reject
          </Button>
          <ThreadToolbar {...props} inline />
        </span>
      ) : null}
    </div>
  );
}

/** The thread's toolbar: Resolve, or Reopen once resolved, with the key that does it for the
 *  selected thread, then the root's More menu. */
function ThreadToolbar({
  inline = false,
  ...props
}: ThreadProps & { inline?: boolean }): ReactNode {
  const { thread, isClosed, expanded, onAction, onEditingChange, onToggle } = props;
  const root = thread.root.comment;
  const action = resolveActionOf(thread, isClosed);
  const menu = postMenuOf(props, root);
  if (action === undefined && menu === undefined) return null;
  const label = action === "reopen" ? "Reopen thread" : "Resolve thread";
  return (
    <ThreadActions className={inline ? "static" : undefined} label="Thread actions" of="thread">
      {action === undefined ? null : (
        <HotkeyTooltip commandId="margin-thread.resolve" label={label}>
          <Button
            aria-label={label}
            onClick={() => onAction(root.id, action)}
            size="icon-xs"
            variant="ghost"
          >
            {action === "reopen" ? <RotateCcwIcon aria-hidden /> : <CheckIcon aria-hidden />}
          </Button>
        </HotkeyTooltip>
      )}
      {menu === undefined ? null : (
        <PostMenu
          {...menu}
          onEdit={() => {
            onEditingChange(root.id);
            if (!expanded) onToggle();
          }}
        />
      )}
    </ThreadActions>
  );
}

/** What a post's More menu offers: Edit to its author, and its link and reference. */
interface PostMenuItems {
  editable: boolean;
  link: string | undefined;
  reference: string | undefined;
}

function postMenuOf(
  { owner, isClosed, viewerLogin, savingCommentEditId, editingCommentId }: ThreadProps,
  comment: ThreadComment
): PostMenuItems | undefined {
  const editable =
    editingCommentId !== comment.id &&
    canEditPost(comment, { isClosed, login: viewerLogin, savingCommentEditId });
  const route = itemRoute("comment", comment, owner.kind === "document" ? owner : undefined);
  if (!editable && route === undefined) return undefined;
  return {
    editable,
    link: commentLink(comment, owner),
    reference: route === undefined ? undefined : referenceOf(route),
  };
}

/** Puts `text` on the clipboard, and a toast says `done`. */
function copy(text: string, done: string) {
  const say = useNotices.getState().say;
  navigator.clipboard.writeText(text).then(
    () => say(done),
    () => say("Could not copy. Select the text and copy it.", true)
  );
}

/** A post's More menu: Edit, Copy link and Copy reference, as the post allows. */
function PostMenu({ editable, link, reference, onEdit }: PostMenuItems & { onEdit(): void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button aria-label="More actions" size="icon-xs" variant="ghost" />}
      >
        <EllipsisIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {editable ? (
          <DropdownMenuItem onClick={onEdit}>
            <PencilIcon aria-hidden />
            Edit
          </DropdownMenuItem>
        ) : null}
        {link === undefined ? null : (
          <DropdownMenuItem onClick={() => copy(link, "Copied link")}>
            <LinkIcon aria-hidden />
            Copy link
          </DropdownMenuItem>
        )}
        {reference === undefined ? null : (
          <DropdownMenuItem onClick={() => copy(reference, "Copied reference")}>
            <AtSignIcon aria-hidden />
            Copy reference
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The change a suggestion proposes: the marked words struck out over the new words, each side
 *  as its exact characters. `clamp` holds each to two lines. */
function SuggestionDiff({
  clamp,
  quote,
  suggestion,
}: {
  clamp: boolean;
  quote: string;
  suggestion: Suggestion;
}): ReactNode {
  return (
    <ReferenceHostIs host="diff">
      <ForkView>
        <TextChange
          added={
            <MarkdownBody
              markdown={suggestion.replace_with}
              surface="margin-suggestion-diff"
              variant="inline"
            />
          }
          clamp={clamp}
          removed={
            <MarkdownBody markdown={quote} surface="margin-suggestion-diff" variant="inline" />
          }
        />
      </ForkView>
    </ReferenceHostIs>
  );
}

/** The document's own words a thread is on: the reading list's `anchor-quote`. */
function Quote({ words }: { words: string }): ReactNode {
  return <ThreadQuote>{words}</ThreadQuote>;
}

/** A closed thread: its words, a preview of its root, and its replies' count. */
function ClosedThread({ thread, now }: { thread: ThreadModel; now: Date }): ReactNode {
  const root = thread.root.comment;
  const deleted = postDeletion(root);
  const suggestion = root.suggestion;
  return (
    <span className="block w-full">
      {suggestion !== null && root.anchor !== null ? (
        <>
          {root.anchor.orphaned ? <TextChanged /> : null}
          <SuggestionDiff clamp quote={root.anchor.quote} suggestion={suggestion} />
          {root.body === DEFAULT_SUGGESTION_NOTE ? null : (
            <RootPreview className="mt-1" comment={root} deleted={deleted} lines={1} />
          )}
        </>
      ) : (
        <>
          {root.anchor === null ? null : <Quote words={root.anchor.quote} />}
          <RootPreview comment={root} deleted={deleted} lines={2} />
        </>
      )}
      {thread.replies.length === 0 ? null : (
        <Text className="mt-1 block" render={<span />} size="caption" tone="muted">
          {thread.replies.length} {thread.replies.length === 1 ? "reply" : "replies"} · last reply{" "}
          {thread.lastReplyAt === undefined ? null : (
            <Time now={now} value={new Date(thread.lastReplyAt)} />
          )}
        </Text>
      )}
    </span>
  );
}

/** A closed thread's root on one or two lines, and its edited mark after the cut. */
function RootPreview({
  className,
  comment,
  deleted,
  lines,
}: {
  className?: string;
  comment: ThreadComment;
  deleted: PostDeletion | null;
  lines: 1 | 2;
}): ReactNode {
  return (
    <span className={cn("flex min-w-0 items-baseline gap-1", className)}>
      {deleted === null ? (
        <MarkdownPreview
          className="min-w-0 flex-1"
          lines={lines}
          markdown={comment.body}
          source={textSourceOf("comment", comment.id, comment.issue_key)}
          surface="margin-thread-preview"
          tree={comment.body_tree}
        />
      ) : (
        <DeletedLine deleted={deleted} />
      )}
      {deleted === null && comment.edited_at !== null ? <Edited /> : null}
    </span>
  );
}

function Edited(): ReactNode {
  return (
    <Text className="shrink-0" render={<span />} size="caption" tone="muted">
      {` · ${POST_MARK_WORDS.edited}`}
    </Text>
  );
}

/** Where a deleted post's words were: who deleted it. Its replies keep their own text. */
function DeletedLine({ deleted }: { deleted: PostDeletion }): ReactNode {
  return (
    <Text className="min-w-0 flex-1" render={<span />} tone="muted">
      {deleted.by === null ? (
        POST_MARK_WORDS.deleted
      ) : (
        <>
          {POST_MARK_WORDS.deleted_by} <ActorRef actor={deleted.by} />
        </>
      )}
    </Text>
  );
}

function TextChanged({ children }: { children?: ReactNode }): ReactNode {
  return (
    <Text className="mb-1 block" render={<span />} size="caption" tone="danger">
      Text changed.{children}
    </Text>
  );
}

/** An open thread: the root, its actions, who resolved it, the replies and the reply box. */
function OpenThread(props: ThreadProps): ReactNode {
  const { thread, owner, isClosed, pendingAction, expanded } = props;
  const root = thread.root.comment;
  const rootDeleted = postDeletion(root);
  const suggestion = root.suggestion;
  const decided = suggestion !== null && suggestion.accepted !== null;
  const newestReply = thread.replies.at(-1);
  // An open thread is read once its newest reply has been on screen.
  const markRead = useMarkThreadRead({
    enabled: expanded,
    newestShownAt: newestReply?.created_at,
    owner: owner.kind === "issue" ? { issue: owner.key } : { artifact: owner.artifactId },
    threadId: root.id,
  }).ref;
  const [order] = useThreadOrder();
  const { composerFirst, shown } = threadLayout({
    collapse: false,
    order,
    replies: thread.replies,
  });
  const items = [root, ...thread.replies];
  const verb =
    suggestion?.accepted === true
      ? "Accepted"
      : suggestion?.accepted === false
        ? "Rejected"
        : "Resolved";
  const replyBox =
    rootDeleted === null ? (
      <MentionComposer
        box="margin-thread-reply"
        closed={isClosed}
        finishing={decided}
        inline
        kind="comment"
        mutationKey={props.replyMutationKey}
        onCancelReply={props.onToggle}
        onClose={props.onToggle}
        onSent={() => {}}
        owner={composerOwner(owner)}
        replyParent={root}
        replyTo={{ actor: root.author, excerpt: "", id: root.id, parentKind: "comment" }}
      />
    ) : null;
  return (
    <>
      <Post {...props} comment={root} isRoot />
      {pendingAction ? (
        <Text className="mt-1 block" render={<span role="status" />} size="caption" tone="muted">
          Saving…
        </Text>
      ) : null}
      {thread.resolved && root.resolved_by !== null && root.resolved_at !== null ? (
        <Text className="mt-1 block" render={<p />} size="caption" tone="muted">
          {verb} by <ActorRef actor={root.resolved_by} /> ·{" "}
          <Time now={props.now} value={new Date(root.resolved_at)} />
        </Text>
      ) : null}
      {composerFirst ? replyBox : null}
      {shown.length === 0 ? null : (
        <ol aria-label="Replies" className="mt-2 space-y-2 border-t border-border pt-2">
          {shown.map((reply) => {
            const quoted =
              reply.reply_block == null ? undefined : passageItem(reply.reply_block, items);
            return (
              <li data-reply="" key={reply.id} ref={reply === newestReply ? markRead : undefined}>
                {reply.reply_block == null ? null : (
                  <ReplyQuote
                    author={quoted?.author}
                    block={reply.reply_block}
                    className="mb-1"
                    deleted={postDeletion(quoted)}
                    edited={quoted?.edited_at}
                    excerpt=""
                    source={textSourceOf("comment", quoted?.id, quoted?.issue_key)}
                  />
                )}
                <ThreadPost>
                  <Post {...props} comment={reply} isRoot={false} />
                  <ReplyActions {...props} comment={reply} />
                </ThreadPost>
              </li>
            );
          })}
        </ol>
      )}
      {composerFirst ? null : replyBox}
    </>
  );
}

/** A reply's own More menu, at its corner while it is hovered or holds the focus. */
function ReplyActions(props: ThreadProps & { comment: ThreadComment }): ReactNode {
  const menu = postMenuOf(props, props.comment);
  if (menu === undefined) return null;
  return (
    <ThreadActions label="Reply actions" of="post">
      <PostMenu {...menu} onEdit={() => props.onEditingChange(props.comment.id)} />
    </ThreadActions>
  );
}

/** One post of an open thread, the root or a reply: its words and one quiet byline; or the editor
 *  while its author edits it. */
function Post({
  comment,
  isRoot,
  owner,
  artifactSlug,
  now,
  editingCommentId,
  onEditingChange,
  onEdit,
}: ThreadProps & { comment: ThreadComment; isRoot: boolean }): ReactNode {
  const deleted = postDeletion(comment);
  // An edit whose save is out, or was refused, keeps its editor open until the save lands or the
  // reader drops it. A deleted post takes no edit (409 POST_DELETED), so no editor opens on one.
  const heldEdits = useHeldSendsUnder(COMMENT_EDIT_SENDS);
  const editing =
    deleted === null &&
    (editingCommentId === comment.id ||
      heldEdits.some((held) => held.request.edit?.id === comment.id));
  if (editing) {
    return (
      <MentionComposer
        box="margin-comment-edit"
        edit={{ body: comment.body, id: comment.id }}
        kind="comment"
        mutationKey={commentEditSendKey(comment.id)}
        onClose={() => onEditingChange(undefined)}
        onSent={() => onEditingChange(undefined)}
        owner={composerOwner(owner)}
        saveEdit={onEdit}
      />
    );
  }
  const anchor = comment.anchor;
  const suggestion = comment.suggestion;
  const original =
    isRoot && anchor?.orphaned ? originalTextPath(comment, owner, artifactSlug) : undefined;
  return (
    <div>
      {anchor === null ? null : <Quote words={anchor.quote} />}
      {original === undefined ? null : (
        <TextChanged>
          {" "}
          <OriginalText path={original} />
        </TextChanged>
      )}
      {deleted !== null ? (
        <DeletedLine deleted={deleted} />
      ) : suggestion !== null && anchor !== null ? (
        <>
          <SuggestionDiff clamp={false} quote={anchor.quote} suggestion={suggestion} />
          {comment.body === DEFAULT_SUGGESTION_NOTE ? null : (
            <Body className="mt-1" comment={comment} />
          )}
        </>
      ) : (
        <Body comment={comment} />
      )}
      <ThreadByline
        at={<Time now={now} value={new Date(comment.created_at)} />}
        author={<ActorRef actor={comment.author} />}
        edited={deleted === null && comment.edited_at !== null}
      />
      {deleted === null ? null : <DeletedCommentEdit commentId={comment.id} />}
    </div>
  );
}

function Body({ comment, className }: { comment: ThreadComment; className?: string }): ReactNode {
  return (
    <div className={className}>
      <MarkdownBody
        markdown={comment.body}
        source={textSourceOf("comment", comment.id, comment.issue_key)}
        surface="margin-comment-body"
        tree={comment.body_tree}
      />
    </div>
  );
}

function OriginalText({ path }: { path: string }): ReactNode {
  const navigate = useNavigateHref();
  return (
    <a
      className="underline underline-offset-2"
      href={path}
      onClick={(event) => {
        event.preventDefault();
        navigate(path);
      }}
    >
      View original text
    </a>
  );
}

/**
 * The edit the reader kept for a comment deleted since: Dispatch saves no edit of a deleted post,
 * so it waits in this browser, none of its words drawn, with Copy my edit and Discard my edit.
 */
function DeletedCommentEdit({ commentId }: { commentId: string }): ReactNode {
  const key = commentEditSendKey(commentId);
  const store = useHeldSends();
  const held = useHeldSend(key);
  const unsent = useUnsentDrafts();
  const name = composerNameOf(key);
  const [copy, setCopy] = useState<"idle" | "copied" | "refused">("idle");
  const kept = unsent
    .useAway(name)
    .find((away) => away.replyTo === null && away.anchor === undefined);
  const refused = held?.status === "refused" ? held : undefined;
  const draft = refused?.draft.draft ?? (held === undefined ? kept?.draft : undefined);
  if (draft === undefined) return null;
  return (
    <ThreadNotice
      actions={
        <>
          <Button
            onClick={() => {
              navigator.clipboard.writeText(draft.body).then(
                () => setCopy("copied"),
                () => setCopy("refused")
              );
            }}
            size="xs"
            variant="ghost"
          >
            Copy my edit
          </Button>
          <Button
            onClick={() => {
              if (refused !== undefined) store.discard(key);
              else unsent.forgetAway(name, { anchor: undefined, replyTo: null });
            }}
            size="xs"
            variant="ghost"
          >
            Discard my edit
          </Button>
        </>
      }
      className="mt-2"
    >
      <p>
        This comment was deleted, and Dispatch saves no edit of a deleted comment. Your unsaved edit
        is kept in this browser.
      </p>
      {copy === "copied" ? <p>Your edit is copied.</p> : null}
      {copy === "refused" ? (
        <Text render={<p />} size="caption" tone="danger">
          Your edit was not copied: this browser refused the clipboard. It is still kept here.
        </Text>
      ) : null}
    </ThreadNotice>
  );
}

/** A reply the closed thread keeps, typed and not sent, or refused: the thread says so, with
 *  Reply to go on with it. */
function KeptReplyLine({ thread, replyMutationKey, onToggle }: ThreadProps): ReactNode {
  const root = thread.root.comment;
  const kept = useReplyKept(replyMutationKey);
  if (postDeletion(root) !== null || !kept) return null;
  return (
    <ThreadNotice
      actions={
        <Button onClick={onToggle} size="xs" variant="ghost">
          Reply
        </Button>
      }
    >
      <KeptReply actor={root.author} press="Reply" />
    </ThreadNotice>
  );
}
