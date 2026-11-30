import { cn } from "cn";
import type { ComponentProps } from "react";

/** A page's body under its header: it takes the height left, scrolls on its own and sits on the
 *  gutter. Name it with `aria-label` to make it a region. */
function ScrollBody({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="scroll-body"
      className={cn("min-h-0 flex-1 overflow-y-auto px-gutter py-3", className)}
      {...props}
    />
  );
}

export { ScrollBody };
