import { cn } from "cn";
import type { ComponentProps } from "react";

import { badgeVariants } from "#registry/legion/ui/badge";

/** The one warning-colour mark: a square chip holding a count, and the name a reader hears. It
 *  is 20 px (`count`), or 16 px in a row's leading slot (`slot`), where two digits fit. */
function AttentionMark({
  className,
  count,
  label,
  size = "count",
  ...props
}: Omit<ComponentProps<"span">, "aria-label" | "children"> & {
  count: number;
  label: string;
  size?: "count" | "slot";
}) {
  return (
    <span
      aria-label={label}
      data-slot="attention-mark"
      role="img"
      className={cn(badgeVariants({ size, variant: "warning" }), "border-transparent", className)}
      {...props}
    >
      {count}
    </span>
  );
}

export { AttentionMark };
