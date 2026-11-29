import { ChevronRightIcon } from "lucide-react";

/** The fold mark (LR7): a chevron before the label, turned while its `group/fold` control is
 *  expanded. */
function FoldMark() {
  return (
    <ChevronRightIcon
      aria-hidden
      className="size-3.5 shrink-0 text-muted-foreground group-aria-expanded/fold:rotate-90"
    />
  );
}

export { FoldMark };
