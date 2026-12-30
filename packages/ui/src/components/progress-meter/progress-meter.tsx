import type { ComponentProps } from "react";
import { textVariants } from "#registry/legion/lib/typography";
import { cn } from "#registry/legion/lib/utils";

/** How much of a set is done, as one short bar and its words, `2 of 7 done`: the solid part is
 *  done, and the paler part after it is under way. Nothing for an empty set. */
function ProgressMeter({
  className,
  done,
  active = 0,
  total,
  word = "done",
  ...props
}: Omit<ComponentProps<"span">, "children"> & {
  done: number;
  /** Under way: drawn after the done part, and not said in the words. */
  active?: number;
  total: number;
  /** What the done part is, such as "passed". */
  word?: string;
}) {
  if (total === 0) return null;
  return (
    <span
      className={cn("inline-flex items-center gap-2", className)}
      data-slot="progress-meter"
      {...props}
    >
      <svg
        aria-hidden="true"
        className="h-1 w-16 rounded-sm bg-accent"
        preserveAspectRatio="none"
        viewBox={`0 0 ${total} 1`}
      >
        <rect className="fill-foreground" height="1" width={done} />
        <rect className="fill-track" height="1" width={active} x={done} />
      </svg>
      <span
        className={cn(textVariants({ size: "caption", tone: "muted" }), "shrink-0 tabular-nums")}
      >
        {done} of {total} {word}
      </span>
    </span>
  );
}

export { ProgressMeter };
