import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";

/** A thread of comments in a side column: a quiet block with no card and no border, which the
 *  selected or hovered thread fills with the selected row's colour. Its `ThreadActions` show
 *  while it is hovered or holds the focus. */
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
      className={cn(
        "group/thread relative rounded-md px-3 py-2",
        active && "bg-row-selected",
        className
      )}
      data-active={active ? "" : undefined}
      data-slot="thread-item"
      {...props}
    />
  );
}

/** One post of a thread, such as a reply, whose own `ThreadActions` show while it is hovered or
 *  holds the focus. */
function ThreadPost({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("group/post relative", className)} data-slot="thread-post" {...props} />
  );
}

/** Where each kind of actions shows: under the pointer, or holding the focus. */
const SHOWN_ON = {
  post: "group-hover/post:opacity-100 group-focus-within/post:opacity-100",
  thread: "group-hover/thread:opacity-100 group-focus-within/thread:opacity-100",
} as const;

/** A thread's or a post's small buttons at its top right, shown while it is hovered or holds the
 *  focus, and always on a touch screen, which has no hover. */
function ThreadActions({
  of,
  label,
  children,
  className,
}: {
  /** Whose actions: the whole thread's, or one post's. */
  of: keyof typeof SHOWN_ON;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-label={label}
      className={cn(
        "absolute top-1 right-1 flex items-center gap-0.5 rounded-md border border-border bg-background opacity-0 pointer-coarse:opacity-100",
        SHOWN_ON[of],
        className
      )}
      data-slot="thread-actions"
      role="toolbar"
    >
      {children}
    </div>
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

/** A post's byline, one quiet line: its author, when it was written and whether it was edited
 *  since. A post's controls are in its `ThreadActions`, never here. */
function ThreadByline({
  author,
  at,
  edited = false,
  className,
}: {
  author: ReactNode;
  at: ReactNode;
  edited?: boolean;
  className?: string;
}) {
  return (
    <p
      className={cn(
        textVariants({ size: "caption", tone: "muted" }),
        "mt-1 flex min-w-0 items-center gap-1",
        className
      )}
      data-slot="thread-byline"
    >
      {author}
      <span aria-hidden="true">·</span>
      {at}
      {edited ? <span>edited</span> : null}
    </p>
  );
}

/** A line a thread says about something the reader keeps, such as a reply not sent or an edit
 *  not saved: muted words read out as a status, then `actions` as small buttons after them. */
function ThreadNotice({
  actions,
  children,
  className,
}: {
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("mt-1 flex flex-wrap items-center gap-1", className)}
      data-slot="thread-notice"
    >
      <div className={textVariants({ size: "caption", tone: "muted" })} role="status">
        {children}
      </div>
      {isDrawn(actions) ? <span className="flex items-center gap-1">{actions}</span> : null}
    </div>
  );
}

export { ThreadActions, ThreadByline, ThreadItem, ThreadNotice, ThreadPost, ThreadQuote };
