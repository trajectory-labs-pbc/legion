import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@legion/ui/ui/collapsible";
import { type ReactNode, useState } from "react";

import { FoldMark } from "./fold-mark";
import type { Opening } from "./one-open";

/** A fold that the page can ask to open. `request` names what asks, while something does: each new
 *  one opens it, and the reader is free to close it again. */
export function useAskedFold(request: string | undefined): Opening {
  const [open, onOpenChange] = useState(request !== undefined);
  const [answered, setAnswered] = useState(request);
  if (request !== answered) {
    setAnswered(request);
    if (request !== undefined) onOpenChange(true);
  }
  return { onOpenChange, open };
}

/** Detail a reader asks for, folded under its name in one list-row line; `count` sums it up. It
 *  opens and closes itself unless `opening` holds it. */
export function Fold({
  id,
  title,
  count,
  opening,
  children,
}: {
  id?: string;
  title: string;
  count?: number;
  opening?: Opening;
  children: ReactNode;
}): ReactNode {
  return (
    <Collapsible id={id} {...opening}>
      <CollapsibleTrigger
        className={cn(
          textVariants({ tone: "muted" }),
          "group/fold -mx-3 flex h-list-row-1 w-[calc(100%+--spacing(6))] items-center gap-2 rounded-md px-3 hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        )}
      >
        <FoldMark />
        {title}
        {count === undefined ? null : <span className="tabular-nums">{count}</span>}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
