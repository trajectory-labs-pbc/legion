import { cn } from "cn";
import type { ReactNode } from "react";

/** A proposed change to some text: the words it removes, struck out, over the words it puts in
 *  their place. `clamp` holds each side to two lines. */
function TextChange({
  removed,
  added,
  clamp = false,
  className,
}: {
  removed: ReactNode;
  added: ReactNode;
  clamp?: boolean;
  className?: string;
}) {
  const side = cn("block rounded-sm px-2 py-1", clamp && "line-clamp-2");
  return (
    <span className={cn("block space-y-1", className)} data-slot="text-change">
      <del className={cn(side, "bg-danger-tint text-danger")}>{removed}</del>
      <ins className={cn(side, "bg-success-tint text-success no-underline")}>{added}</ins>
    </span>
  );
}

export { TextChange };
