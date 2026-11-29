import { useTitleOut } from "@legion/ui/blocks/record-view";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { RecordTitleOutContext } from "@legion/ui/lib/record-frame";
import { textBoxCentred, textBoxClass } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, type Ref, useCallback, useRef } from "react";

import { JumpToLatest } from "./jump-to-latest";

/**
 * The turns of a conversation, in one scroller, in shadcn's Message Scroller shape: the scroller,
 * its content as a log, and the button back to the end. Where the reader is, and so whether the
 * button shows and what it counts, is the caller's (`follow`); the scroller is handed to it
 * (`viewportRef`), and every turn inside carries its key in `data-message-id`. The turns sit in
 * the one text box, centred as a record's body is, after the conversation's title, which scrolls
 * with them (IV2). The header's bar names the conversation only once that title has scrolled out
 * (IV4), as a record's does.
 */
export function MessageList({
  label,
  header,
  title,
  notice,
  empty,
  busy,
  follow,
  viewportRef,
  jumpRef,
  children,
}: {
  label: string;
  /** A `RecordHeader`, whose bar names the conversation while the title is out of view. */
  header: ReactNode;
  /** The conversation's `RecordTitle`, the text box's first block. */
  title: ReactNode;
  /** Lines about the conversation as a whole, above the scroller so they stay in view. */
  notice?: ReactNode;
  /** The turns are the empty state, which takes the middle of the scroller. */
  empty: boolean;
  /** A turn still streams: the log holds its announcement until the turn is whole. */
  busy: boolean;
  /** Whether the reader is at the live end, and the turns that arrived since they left it. The
   *  jump back is the conversation's command. */
  follow: { atEnd: boolean; newCount: number };
  viewportRef: (element: HTMLDivElement | null) => void;
  /** The jump while it shows, which floating notices keep clear of. */
  jumpRef?: Ref<HTMLSpanElement>;
  children: ReactNode;
}): ReactNode {
  const scroller = useRef<HTMLDivElement | null>(null);
  const titleBlock = useRef<HTMLDivElement>(null);
  const titleOut = useTitleOut(scroller, titleBlock, true);
  const viewport = useCallback(
    (element: HTMLDivElement | null) => {
      scroller.current = element;
      viewportRef(element);
    },
    [viewportRef]
  );
  return (
    <RecordTitleOutContext value={titleOut}>
      {header}
      <div className="relative flex min-h-0 flex-1 flex-col">
        {notice === undefined ? null : (
          <div className={cn(textBoxClass, textBoxCentred, "flex flex-col gap-1 px-gutter pt-3")}>
            {notice}
          </div>
        )}
        {/* No overflow anchoring: every adjustment is the follow's own, so none reaches it as a
          scroll the reader made. Its first child is what the follow measures. The bar's room on
          both edges keeps the turns over the box, which has no bar. */}
        {/* biome-ignore lint/a11y/useSemanticElements: the follow measures this scroller as a div. */}
        <div
          aria-label="Messages"
          className="scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto overflow-anchor-none"
          data-testid="conversation-viewport"
          ref={viewport}
          role="region"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls a transcript that holds no button from this tab stop.
          tabIndex={0}
        >
          <div className={cn(textBoxClass, textBoxCentred, "min-h-full px-gutter py-6")}>
            <div ref={titleBlock}>{title}</div>
            <div
              aria-busy={busy}
              aria-label={label}
              // A new turn is read out; a streamed piece of one is not.
              aria-relevant="additions"
              className={cn("flex flex-col gap-6", empty && "flex-1")}
              role="log"
            >
              {children}
            </div>
          </div>
        </div>
        {follow.atEnd ? null : (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <span
              className={cn("pointer-events-auto", panelMotion)}
              data-testid="conversation-jump"
              ref={jumpRef}
            >
              <JumpToLatest newCount={follow.newCount} />
            </span>
          </div>
        )}
      </div>
    </RecordTitleOutContext>
  );
}
