import { FailureNotice } from "@legion/ui/blocks/failure-notice";
import { Heading } from "@legion/ui/components/heading";
import { Separator } from "@legion/ui/components/separator";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";
import type { MarginOwner, MarginSheetModel } from "@/data/margin";
import { DecisionList, MarginAskCard } from "@/upstream/widgets/margin-parts";
import { Threads } from "./threads";

/**
 * The Comments tab: the asks that need the reader, then the decided ones, the threads, the
 * decisions, and a line when there is nothing. A failed read is said where its items would be.
 */
export function CommentsList({
  model,
  owner,
  artifactSlug,
}: {
  model: MarginSheetModel;
  owner: MarginOwner;
  artifactSlug: string;
}): ReactNode {
  const { actions, items, placement, selection } = model;
  const { needsYou, historicalAsks, decisions } = items;
  // Every ask is one keyed list, the "Needs you" heading an item in it: an ask the reader answers
  // moves from the open group to the decided one under the same parent, so its card moves rather
  // than mounting again, and a reply started in its thread stays.
  const decided = items.commentsError
    ? []
    : historicalAsks.filter((ask) => !needsYou.some((open) => open.id === ask.id));
  const asks: ReactNode[] = [];
  if (needsYou.length > 0) {
    asks.push(
      <Heading key="needs-you" size="label" tone="muted">
        Needs you
      </Heading>
    );
  }
  for (const [section, list] of [
    ["needs-you", needsYou],
    ["decided", decided],
  ] as const) {
    for (const ask of list) {
      asks.push(
        <MarginAskCard
          artifactSlug={artifactSlug}
          ask={ask}
          key={ask.id}
          owner={owner}
          section={section}
          selected={selection.selectedItemId === ask.id || selection.hoveredItemId === ask.id}
        />
      );
    }
    if (section === "needs-you" && list.length > 0) asks.push(<Separator key="needs-you-end" />);
  }
  const empty =
    items.threads.length === 0 &&
    items.resolvedThreads.length === 0 &&
    historicalAsks.length === 0 &&
    needsYou.length === 0 &&
    decisions.length === 0 &&
    !items.asksPending &&
    !items.commentsPending &&
    !items.answeredAsksPending;
  return (
    <section aria-label="Margin review items" className="space-y-3">
      {asks}
      {actions.onRetryAnsweredAsk === undefined ? null : (
        <FailureNotice
          note={"Could not load this document's asks."}
          retry={actions.onRetryAnsweredAsk}
          retrying={items.answeredAsksPending}
        />
      )}
      {items.commentsError ? (
        <FailureNotice
          note={"Could not load this document's comments."}
          retry={actions.onRetryComments}
        />
      ) : (
        <>
          <Threads artifactSlug={artifactSlug} model={model} now={new Date()} owner={owner} />
          <DecisionList
            blockPlacements={placement.blockPlacements}
            decisions={decisions}
            hoveredItemId={selection.hoveredItemId}
            onSelect={items.onSelectCard}
            selectedItemId={selection.selectedItemId}
          />
          {empty ? (
            <Text render={<p />} tone="muted">
              No comments, asks, or suggestions on this document.
            </Text>
          ) : null}
        </>
      )}
    </section>
  );
}
