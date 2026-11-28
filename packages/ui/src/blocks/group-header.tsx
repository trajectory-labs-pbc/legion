import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { Count } from "#registry/legion/ui/count";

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

/** A group's header in a list: one 36 px line that folds its group (LR7). It shows the fold
 *  mark, the group's glyph, its name and its count, and `end` at the right. The whole band but
 *  `end` folds it. `ListView` keeps it at the list's top while its group scrolls under it. */
function GroupHeader({
  title,
  count,
  glyph,
  end,
  open,
  onOpenChange,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: ReactNode;
  count?: number;
  glyph?: ReactNode;
  end?: ReactNode;
  /** Whether the group's rows show. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <div
      className={cn("flex h-list-row-1 shrink-0 items-center bg-muted", className)}
      data-slot="group-header"
      {...props}
    >
      <button
        aria-expanded={open}
        className="group/fold flex min-w-0 flex-1 items-center gap-2 self-stretch px-gutter focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        onClick={() => onOpenChange(!open)}
        type="button"
      >
        {/* The rows' 16 px leading slot, so the name starts where a row's second part does. */}
        <span className="flex w-4 shrink-0" data-slot="group-header-fold">
          <FoldMark />
        </span>
        {/* The name says what the glyph shows, so a reader hears it once. */}
        {isDrawn(glyph) ? (
          <span aria-hidden="true" className="flex shrink-0">
            {glyph}
          </span>
        ) : null}
        <span className={cn(textVariants({ weight: "medium" }), "min-w-0 truncate")}>{title}</span>
        {count === undefined ? null : <Count value={count} />}
      </button>
      {isDrawn(end) ? (
        <div className="flex shrink-0 items-center gap-1 pr-gutter">{end}</div>
      ) : null}
    </div>
  );
}

export { FoldMark, GroupHeader };
