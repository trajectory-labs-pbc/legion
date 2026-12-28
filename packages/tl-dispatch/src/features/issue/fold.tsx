import { textVariants } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@legion/ui/ui/collapsible";
import { type ReactNode, useState } from "react";

import { FoldMark } from "./fold-mark";
import { type Opening, useOneOpen } from "./one-open";

/** Folds of which one at most is open. `asked` names one to open: it opens each time it comes to be
 *  asked for, and at each new `occasion` while it is, so an address followed again opens it again. */
export function useOneFold<Name extends string>(
  asked: Name | undefined,
  occasion: string
): (name: Name) => Opening {
  const asking = asked === undefined ? undefined : occasion;
  const fold = useOneOpen(asked);
  const [answered, setAnswered] = useState(asking);
  if (asking !== answered) {
    setAnswered(asking);
    if (asked !== undefined) fold(asked).onOpenChange(true);
  }
  return fold;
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
