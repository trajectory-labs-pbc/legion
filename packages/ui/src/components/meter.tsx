import { cn } from "cn";
import type { ComponentProps } from "react";

/** A share of a whole as a thin bar: `value` of `max`, named by `aria-label`. `danger` paints
 *  the filled part when the share is near its limit. The caller sets the width. */
function Meter({
  className,
  value,
  max,
  tone = "default",
  ...props
}: Omit<ComponentProps<"span">, "children" | "role"> & {
  value: number;
  max: number;
  tone?: "default" | "danger";
}) {
  const share = max === 0 ? 0 : Math.round((value / max) * 100);
  return (
    <span
      aria-valuemax={max}
      aria-valuemin={0}
      aria-valuenow={value}
      data-slot="meter"
      role="progressbar"
      className={cn("flex h-1.5 overflow-hidden bg-track", className)}
      {...props}
    >
      <span
        className={cn("block", tone === "danger" ? "bg-danger" : "bg-foreground")}
        style={{ width: `${share}%` }}
      />
    </span>
  );
}

export { Meter };
