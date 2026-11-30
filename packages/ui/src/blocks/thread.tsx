import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";

/** A thread of comments in a side column: a quiet block with no card and no border, which the
 *  selected or hovered thread fills with the selected row's colour. */
function ThreadItem({
  active = false,
  className,
  ...props
}: ComponentProps<"article"> & {
  /** The thread is selected, open or hovered. */
  active?: boolean;
}) {
  return (
    <article
      className={cn("rounded-md px-3 py-2", active && "bg-row-selected", className)}
      data-active={active ? "" : undefined}
      data-slot="thread-item"
      {...props}
    />
  );
}

/** The words a thread is about, as muted text on at most two lines, set in from the edge. */
function ThreadQuote({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      className={cn(
        textVariants({ size: "caption", tone: "muted" }),
        "mb-1 line-clamp-2 block pl-4",
        className
      )}
      data-slot="thread-quote"
      {...props}
    />
  );
}

/** A post's byline: its author, when it was written and whether it was edited since, then `end`
 *  at the right, such as the post's own controls. */
function ThreadByline({
  author,
  at,
  edited = false,
  end,
  className,
}: {
  author: ReactNode;
  at: ReactNode;
  edited?: boolean;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("mt-1 flex min-w-0 items-center gap-1", className)}
      data-slot="thread-byline"
    >
      <p
        className={cn(
          textVariants({ size: "caption", tone: "muted" }),
          "flex min-w-0 flex-1 items-center gap-1"
        )}
      >
        {author}
        <span aria-hidden="true">·</span>
        {at}
        {edited ? <span>edited</span> : null}
      </p>
      {isDrawn(end) ? <span className="flex shrink-0 items-center gap-1">{end}</span> : null}
    </div>
  );
}

export { ThreadByline, ThreadItem, ThreadQuote };
