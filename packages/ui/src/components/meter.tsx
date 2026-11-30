import { cn } from "cn";
import type { ComponentProps } from "react";

/** A share of a whole as a thin bar: `value` of `max`, named by `aria-label`. `danger` paints
 *  the filled part when the share is near its limit. The caller sets the width. The bar is an
 *  SVG on a 0 to 100 scale, so the share needs no style prop. */
function Meter({
  className,
  value,
  max,
  tone = "default",
  ...props
}: Omit<ComponentProps<"svg">, "children" | "role" | "viewBox"> & {
  value: number;
  max: number;
  tone?: "default" | "danger";
}) {
  const share = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <svg
      aria-valuemax={max}
      aria-valuemin={0}
      aria-valuenow={value}
      className={cn("block h-1.5 bg-track", className)}
      data-slot="meter"
      preserveAspectRatio="none"
      role="progressbar"
      viewBox="0 0 100 1"
      {...props}
    >
      <rect
        className={tone === "danger" ? "fill-danger" : "fill-foreground"}
        height={1}
        width={share}
      />
    </svg>
  );
}

export { Meter };
