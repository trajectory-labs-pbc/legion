import type { ReactNode } from "react";

import { FoldClosedIcon, FoldOpenIcon } from "@/commands/icons";

/** The chevron of a fold's trigger, which carries the class `group/fold`: right while closed, down
 *  while open. */
export function FoldMark(): ReactNode {
  return (
    <span aria-hidden className="flex shrink-0 text-muted-foreground [&_svg]:size-3.5">
      <FoldClosedIcon className="group-aria-expanded/fold:hidden" />
      <FoldOpenIcon className="hidden group-aria-expanded/fold:block" />
    </span>
  );
}
