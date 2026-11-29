import { textBoxCentred, textBoxClass } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";

import { JumpToLatest } from "./jump-to-latest";

/** How close to the end, in pixels, still counts as reading the newest turn. */
const AT_END_PX = 48;

/**
 * The turns of a conversation, in one scroller that follows the newest turn while the reader is
 * at the end. Once the reader scrolls up it stays where they are, and "Jump to latest" brings
 * them back. The turns sit in the one text box, centred as a record's body is, after the
 * conversation's title, which scrolls with them (IV2).
 */
export function MessageList({
  label,
  title,
  notice,
  children,
}: {
  label: string;
  /** The conversation's `RecordTitle`, the text box's first block. */
  title: ReactNode;
  /** Lines about the conversation as a whole, above the scroller so they stay in view. */
  notice?: ReactNode;
  children: ReactNode;
}): ReactNode {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [atEnd, setAtEnd] = useState(true);

  const toEnd = useCallback(() => {
    const element = scroller.current;
    if (element !== null) element.scrollTop = element.scrollHeight;
  }, []);

  // A turn that arrives, or grows as its text paints, keeps a following reader at the end.
  useLayoutEffect(() => {
    const element = content.current;
    if (element === null) return;
    const observer = new ResizeObserver(() => {
      if (following.current) toEnd();
    });
    observer.observe(element);
    toEnd();
    return () => observer.disconnect();
  }, [toEnd]);

  const onScroll = () => {
    const element = scroller.current;
    if (element === null) return;
    const end = element.scrollHeight - element.scrollTop - element.clientHeight < AT_END_PX;
    following.current = end;
    setAtEnd(end);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {notice === undefined ? null : (
        <div className={cn(textBoxClass, textBoxCentred, "flex flex-col gap-1 px-gutter pt-3")}>
          {notice}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto" onScroll={onScroll} ref={scroller}>
        <div className={cn(textBoxClass, textBoxCentred, "px-gutter py-6")} ref={content}>
          {title}
          <div aria-label={label} className="flex flex-col gap-6" role="log">
            {children}
          </div>
        </div>
      </div>
      {atEnd ? null : (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <span className="pointer-events-auto">
            <JumpToLatest
              onJump={() => {
                following.current = true;
                setAtEnd(true);
                toEnd();
              }}
            />
          </span>
        </div>
      )}
    </div>
  );
}
