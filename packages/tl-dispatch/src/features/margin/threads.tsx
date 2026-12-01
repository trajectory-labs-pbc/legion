import { Heading } from "@legion/ui/components/heading";
import { type ReactNode, useCallback, useMemo } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import {
  isAnchoredThread,
  type MarginItemAction,
  type MarginOwner,
  type MarginSheetModel,
  marginReplySendKey,
  resolveActionOf,
  type Thread as ThreadModel,
  threadMarkId,
  threadPlacement,
  useCardStack,
} from "@/data/margin";
import { Thread } from "./thread";

/** Where a thread's words, or its block, stand in the page: the element the document draws. */
function anchorElement(thread: ThreadModel): HTMLElement | null {
  const anchor = thread.anchor;
  if (anchor === null) return null;
  if (!anchor.orphaned) {
    return window.document.querySelector<HTMLElement>(`[data-id="${CSS.escape(anchor.mark_id)}"]`);
  }
  return typeof anchor.block_id === "string"
    ? window.document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(anchor.block_id)}"]`)
    : null;
}

const keyOf = (thread: ThreadModel): string => thread.key;

/** `r` on the selected thread: Resolve, or Reopen once it is resolved. */
const useThreadKeys = defineActions(
  appCatalog,
  "margin-thread",
  ({
    thread,
    isClosed,
    onAction,
  }: {
    thread: ThreadModel | undefined;
    isClosed: boolean;
    onAction: (id: string, action: MarginItemAction) => void;
  }) => {
    const action = thread === undefined ? undefined : resolveActionOf(thread, isClosed);
    return {
      resolve: {
        enabled: action !== undefined,
        label: action === "reopen" ? "Reopen thread" : "Resolve thread",
        run: () => {
          if (thread !== undefined && action !== undefined) {
            onAction(thread.root.comment.id, action);
          }
        },
      },
    };
  }
);

/**
 * The document's threads: those beside their words, each at its words' height and 8 px under the
 * one above when they would overlap; then, under "Discussion", those whose words and block are
 * gone; then, while the head's Resolved is on, the resolved ones. A thread's section follows its
 * data, never whether its words are placed yet, so a thread keeps its place, and an editor in it
 * keeps its text, when the placement comes.
 */
export function Threads({
  model,
  owner,
  artifactSlug,
  now,
}: {
  model: MarginSheetModel;
  owner: MarginOwner;
  artifactSlug: string;
  now: Date;
}): ReactNode {
  const { actions, items, placement, selection } = model;
  const { threads } = items;
  const { anchored, discussion } = useMemo(
    () => ({
      anchored: threads.filter(isAnchoredThread),
      discussion: threads.filter((thread) => !isAnchoredThread(thread)),
    }),
    [threads]
  );
  const { markPlacements, blockPlacements } = placement;
  // A thread wants its words' height in the document, or its block's; one not placed yet stacks
  // under the thread before it.
  const wantedTop = useCallback(
    (thread: ThreadModel, origin: number) => {
      const placed = threadPlacement(thread, markPlacements, blockPlacements);
      if (placed === undefined) return undefined;
      const element = anchorElement(thread);
      return element === null ? placed.top : element.getBoundingClientRect().top - origin;
    },
    [blockPlacements, markPlacements]
  );
  const { cardRef, region, topOf } = useCardStack(anchored, keyOf, wantedTop);
  const selected = [...threads, ...items.resolvedThreads].find(
    (thread) => thread.key === selection.selectedItemId
  );
  useRegisterCommands(
    appCatalog,
    "margin-thread",
    useThreadKeys({ isClosed: items.isClosed, onAction: actions.onAction, thread: selected })
  );
  const draw = (thread: ThreadModel) => (
    <Thread
      actionFailure={items.actionFailure?.id === thread.key ? items.actionFailure : undefined}
      artifactSlug={artifactSlug}
      editingCommentId={selection.editingCommentId}
      expanded={selection.expandedThreadKey === thread.key}
      hovered={
        selection.hoveredItemId === thread.key || selection.hoveredMarkId === threadMarkId(thread)
      }
      isClosed={items.isClosed}
      key={thread.key}
      now={now}
      onAction={actions.onAction}
      onEdit={actions.onEdit}
      onEditingChange={actions.onEditingChange}
      onRetryAction={actions.onRetryAction}
      onSelect={() => items.onSelectCard(thread.key, thread.anchor?.block_id ?? undefined)}
      onToggle={() => actions.onToggleThread(thread.key)}
      owner={owner}
      pendingAction={items.pendingActionIds.has(thread.key)}
      replyMutationKey={marginReplySendKey(thread.key)}
      savingCommentEditId={selection.savingCommentEditId}
      selected={selection.selectedItemId === thread.key}
      thread={thread}
      viewerLogin={items.viewerLogin}
    />
  );
  return (
    <div className="space-y-3">
      {anchored.length === 0 ? null : (
        <section aria-label="Anchored comments" className="grid" ref={region}>
          {anchored.map((thread) => (
            <div
              className="col-start-1 row-start-1 self-start"
              key={thread.key}
              ref={cardRef(thread.key)}
              style={{ marginTop: topOf(thread.key) }}
            >
              {draw(thread)}
            </div>
          ))}
        </section>
      )}
      {discussion.length === 0 ? null : (
        <section aria-labelledby="margin-discussion" className="space-y-1">
          <Heading id="margin-discussion" size="label" tone="muted">
            Discussion
          </Heading>
          {discussion.map(draw)}
        </section>
      )}
      {selection.showResolved && items.resolvedThreads.length > 0 ? (
        <section aria-labelledby="margin-resolved" className="space-y-1">
          <Heading id="margin-resolved" size="label" tone="muted">
            Resolved
          </Heading>
          {items.resolvedThreads.map(draw)}
        </section>
      ) : null}
    </div>
  );
}
