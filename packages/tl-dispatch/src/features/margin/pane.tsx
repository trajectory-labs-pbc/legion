import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { PanelRightOpenIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

import {
  asksInOrder,
  clampMarginWidth,
  DEFAULT_MARGIN_WIDTH,
  type MarginSheetModel,
  type MarginTab,
  stepAsk,
  useMarginSheet,
} from "@/data/margin";
import {
  COMPACT_VIEWPORT_QUERY,
  useMargin,
  useMarginDrawer,
  useMediaQuery,
} from "@/upstream/shell";
import { Margin as UpstreamMargin } from "@/upstream/widgets/margin";
import {
  CommentsTab,
  MarginComposerSlot,
  MarginKeptDrafts,
  PinnedTab,
} from "@/upstream/widgets/margin-parts";
import { MarginHeader } from "./header";
import { ResizeHandle } from "./resize-handle";

export interface MarginPaneProps {
  /** The page has a margin: an issue or a document. */
  hasMargin: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  width: number;
  onWidthChange: (width: number) => void;
}

/**
 * The margin beside a document. From 1280 px it is the fork's column: a quiet head and what the
 * margin holds, beside the page, at the width the reader gave it. Below 1280 px, and as the issue
 * page's Details drawer, it is still upstream's sheet.
 */
export function MarginPane(props: MarginPaneProps): ReactNode {
  const compact = useMediaQuery(COMPACT_VIEWPORT_QUERY);
  const drawer = useMarginDrawer();
  if (compact || drawer !== undefined) {
    const { collapsed, onCollapsedChange, onWidthChange, width } = props;
    return (
      <UpstreamMargin
        collapsed={collapsed}
        onCollapsedChange={onCollapsedChange}
        onWidthChange={onWidthChange}
        width={width}
      />
    );
  }
  return <MarginColumn {...props} />;
}

/** The tabs an owner's margin has: a document's has Comments alone. */
function tabsOf(model: MarginSheetModel): readonly MarginTab[] {
  const kind = model.items.owner?.kind;
  if (kind === "issue") return ["comments", "pinned"];
  return kind === "document" ? ["comments"] : [];
}

/**
 * The column. Hidden, it folds to a rail at the window's right edge whose one button shows it
 * again; the column stays mounted under the rail, so a composer's unsent text is still there.
 */
function MarginColumn({
  hasMargin,
  collapsed,
  onCollapsedChange,
  width,
  onWidthChange,
}: MarginPaneProps): ReactNode {
  const model = useMarginSheet();
  // Each compose the margin shows is the reader's to see, so a hidden column comes back for it;
  // hiding it again with the compose open keeps it hidden.
  const { shownCompose } = useMargin();
  const handled = useRef(shownCompose);
  useEffect(() => {
    if (shownCompose === handled.current) return;
    handled.current = shownCompose;
    if (shownCompose !== undefined && collapsed && hasMargin) onCollapsedChange(false);
  }, [collapsed, hasMargin, onCollapsedChange, shownCompose]);
  if (!hasMargin) return null;
  const shown = clampMarginWidth(width ?? DEFAULT_MARGIN_WIDTH);
  const { items, selection, tab } = model;
  const order = asksInOrder(items.needsYou, model.placement.markPlacements);
  const step = (by: 1 | -1) => {
    const next = stepAsk(order, selection.selectedItemId, by);
    if (next === undefined) return;
    if (tab.value !== "comments") tab.set("comments");
    items.onSelectCard(next.id, next.anchor?.block_id ?? undefined);
  };
  return (
    <>
      {collapsed ? (
        <aside
          aria-label="Collapsed margin"
          className="fixed inset-y-0 right-0 z-10 flex w-14 justify-center pt-2"
          data-testid="margin-rail"
        >
          <Button
            aria-label="Show margin"
            onClick={() => onCollapsedChange(false)}
            size="icon-sm"
            variant="ghost"
          >
            <PanelRightOpenIcon aria-hidden />
          </Button>
        </aside>
      ) : null}
      <div
        className="relative order-3 shrink-0"
        data-testid="desktop-margin-shell"
        hidden={collapsed}
        style={{ width: `${shown}px` }}
      >
        <ResizeHandle onWidthChange={onWidthChange} width={shown} />
        <aside
          aria-label="Review margin"
          className="sticky top-0 flex h-dvh max-h-dvh w-full flex-col border-l border-border bg-background"
          data-expanded="false"
          data-testid="margin-sheet"
          id="review-margin"
        >
          <MarginHeader
            onHide={() => onCollapsedChange(true)}
            onStep={step}
            onTab={tab.set}
            open={order.length}
            tab={tab.value}
            tabs={tabsOf(model)}
          />
          <div
            className="min-h-0 flex-1 overflow-y-auto px-3 pb-6"
            ref={(element) => {
              items.marginRef.current = element;
            }}
          >
            <MarginBody covered={collapsed} model={model} />
          </div>
        </aside>
      </div>
    </>
  );
}

/** What the column holds under its head, by the owner's state and the tab. */
function MarginBody({ model, covered }: { model: MarginSheetModel; covered: boolean }): ReactNode {
  const { actions, composer, filter, items, placement, selection, tab } = model;
  const { owner, visibleArtifact } = items;
  const comments = tab.value === "comments";
  return (
    <>
      {owner === undefined ? (
        <Text className="pt-3" render={<p />} tone="muted">
          Open an issue or document to review its margin.
        </Text>
      ) : null}
      {owner?.kind === "issue" && visibleArtifact === undefined && items.issuePending ? (
        <Text className="pt-3" render={<p />} tone="muted">
          Loading margin…
        </Text>
      ) : null}
      {owner?.kind === "issue" && visibleArtifact === undefined && items.issueError ? (
        <div className="flex items-center gap-2 pt-3" role="alert">
          <Text render={<p />}>Could not load this issue's margin.</Text>
          <Button onClick={actions.onRetryIssue} size="xs" variant="outline">
            Retry
          </Button>
        </div>
      ) : null}
      {tab.value === "pinned" && owner?.kind === "issue" ? (
        <PinnedTab
          conversations={items.pinnedConversations}
          events={items.pinned}
          onUnpin={actions.onUnpin}
          onUnpinConversation={actions.onUnpinConversation}
          pinnedIds={items.pinnedIds}
        />
      ) : null}
      {filter.blockId === undefined ? null : (
        <div className="flex items-center justify-between gap-2 pt-3">
          <Text tone="muted">References for this block</Text>
          <Button onClick={filter.clear} size="xs" variant="ghost">
            Clear filter
          </Button>
        </div>
      )}
      {composer === undefined ? null : (
        <MarginComposerSlot
          composer={composer}
          hidden={!comments}
          isClosed={items.isClosed}
          key={`${composer.anchor.artifact}:${composer.seq ?? ""}`}
          onClose={actions.closeComposer}
          onKindChange={actions.onComposerKindChange}
          onScreen={!covered && comments}
        />
      )}
      {composer === undefined && visibleArtifact !== undefined ? (
        <MarginKeptDrafts
          drafts={items.keptDrafts}
          hidden={!comments}
          onDiscard={actions.discardKeptDraft}
        />
      ) : null}
      {comments && owner !== undefined && visibleArtifact !== undefined ? (
        <CommentsTab
          actionFailure={items.actionFailure}
          answeredAsksPending={items.answeredAsksPending}
          artifactSlug={visibleArtifact.slug}
          asksPending={items.asksPending}
          blockPlacements={placement.blockPlacements}
          commentsError={items.commentsError}
          commentsPending={items.commentsPending}
          decisions={items.decisions}
          editingCommentId={selection.editingCommentId}
          expandedThreadKey={selection.expandedThreadKey}
          foldedAskCount={items.foldedAskCount}
          historicalAsks={items.historicalAsks}
          hoveredItemId={selection.hoveredItemId}
          hoveredMarkId={selection.hoveredMarkId}
          isClosed={items.isClosed}
          markPlacements={placement.markPlacements}
          needsYou={items.needsYou}
          onAction={actions.onAction}
          onEdit={actions.onEdit}
          onEditingChange={actions.onEditingChange}
          onRetryAction={actions.onRetryAction}
          onRetryAnsweredAsk={actions.onRetryAnsweredAsk}
          onRetryComments={actions.onRetryComments}
          onSelectCard={items.onSelectCard}
          onToggleResolved={actions.onToggleResolved}
          onToggleThread={actions.onToggleThread}
          owner={owner}
          pendingActionIds={items.pendingActionIds}
          resolvedThreads={items.resolvedThreads}
          savingCommentEditId={selection.savingCommentEditId}
          selectedItemId={selection.selectedItemId}
          showResolved={selection.showResolved}
          threads={items.threads}
          viewerLogin={items.viewerLogin}
        />
      ) : null}
    </>
  );
}
