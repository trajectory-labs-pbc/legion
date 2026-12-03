import type { ComponentProps } from "react";
import { cn } from "#registry/legion/lib/utils";

import { badgeVariants } from "#registry/legion/ui/badge";

/** The one warning-colour mark: a square chip holding a count, and the name a reader hears. */
function AttentionMark({
  className,
  count,
  label,
  ...props
}: Omit<ComponentProps<"span">, "aria-label" | "children"> & {
  count: number;
  label: string;
}) {
  return (
    <span
      aria-label={label}
      data-slot="attention-mark"
      role="img"
      className={cn(
        badgeVariants({ size: "count", variant: "warning" }),
        "border-transparent",
        className
      )}
      {...props}
    >
      {count}
    </span>
  );
}

export { AttentionMark };
