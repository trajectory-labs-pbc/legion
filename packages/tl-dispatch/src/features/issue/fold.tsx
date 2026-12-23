import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@legion/ui/ui/collapsible";
import { type ReactNode, useState } from "react";

import { FoldMark } from "./fold-mark";

/** Whether a fold is open, where its caller holds it. */
interface FoldOpening {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Folds of which one at most is open. The address opens the one it names (`asked`), at each
 *  `arrival` there, so an address followed again opens it again. */
export function useOneFold<Name extends string>(
  asked: Name | undefined,
  arrival: string
): (name: Name) => FoldOpening {
  const asking = asked === undefined ? undefined : arrival;
  const [open, setOpen] = useState(asked);
  const [answered, setAnswered] = useState(asking);
  if (asking !== answered) {
    setAnswered(asking);
    if (asked !== undefined) setOpen(asked);
  }
  return (name) => ({
    onOpenChange: (next) => setOpen((held) => (next ? name : held === name ? undefined : held)),
    open: open === name,
  });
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
  opening?: FoldOpening;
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
