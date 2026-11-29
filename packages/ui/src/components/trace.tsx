import { cn } from "cn";
import type { ComponentProps } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "#registry/legion/ui/collapsible";
import { FoldMark } from "#registry/legion/ui/fold-mark";
import { Spinner } from "#registry/legion/ui/spinner";

/** The state of the work a line reports. `running` adds a spinner after the line, `error` turns
 *  its icon red; the title says the state too, as colour and motion alone are not read. */
type TraceStatus = "running" | "error" | "pending";

/** The steps of a turn, one line each: reasoning, a tool call, a source. */
function Trace({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="trace"
      className={cn(
        // A line that does not fold keeps its icon under the icons of the lines that do (LR7).
        "flex min-w-0 flex-col items-start *:data-[slot=trace-line]:pl-6",
        className
      )}
      {...props}
    />
  );
}

/** One line: an icon and a title, muted, at the caption size. A span, not a tab stop: wrap it in
 *  a trigger or a link to make it do something. */
function TraceLine({
  status,
  className,
  children,
  ...props
}: ComponentProps<"span"> & { status?: TraceStatus }) {
  return (
    <span
      data-slot="trace-line"
      data-status={status}
      className={cn(
        textVariants({ size: "caption" }),
        "group/trace-line flex min-h-6 min-w-0 items-center gap-2 text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
      {status === "running" ? <Spinner aria-hidden className="size-3.5 shrink-0" /> : null}
    </span>
  );
}

/** A decorative icon, hidden from assistive tech: before the title it names the action. */
function TraceIcon({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="trace-icon"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center [&_svg]:size-3.5 group-data-[status=error]/trace-line:text-danger",
        className
      )}
      {...props}
    />
  );
}

/** One sentence that says what happened ("Ran bun test", "Failed to read a.ts"); it truncates. */
function TraceTitle({ className, ...props }: ComponentProps<"span">) {
  return <span data-slot="trace-title" className={cn("min-w-0 truncate", className)} {...props} />;
}

/** Secondary text after the title, such as a count or a duration; it does not truncate. */
function TraceDescription({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-description"
      className={cn("shrink-0 tabular-nums", className)}
      {...props}
    />
  );
}

/** A line that opens to its detail. */
function TraceCollapsible({ className, ...props }: ComponentProps<typeof Collapsible>) {
  return (
    <Collapsible
      data-slot="trace-collapsible"
      className={cn("flex max-w-full min-w-0 flex-col", className)}
      {...props}
    />
  );
}

/** The button that opens and closes the line, with the fold mark before it (LR7). Its hover is a
 *  fill in the highlight's shape (GP5), pulled out by its padding so the line keeps the text's
 *  edge. */
function TraceCollapsibleTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof CollapsibleTrigger>) {
  return (
    <CollapsibleTrigger
      data-slot="trace-collapsible-trigger"
      className={cn(
        "group/fold -mx-1.5 flex max-w-full min-w-0 items-center gap-2 self-start rounded-md px-1.5 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
      {...props}
    >
      {/* In a slot the icon's size, so the line's icon sits one step in, where `Trace` puts the
          icon of a line that does not fold and the detail starts. */}
      <span className="flex size-4 shrink-0 items-center justify-center">
        <FoldMark />
      </span>
      {children}
    </CollapsibleTrigger>
  );
}

/** The line's detail, under its icon and muted. A block with a muted fill sets its own colour. */
function TraceCollapsibleContent({
  className,
  ...props
}: ComponentProps<typeof CollapsibleContent>) {
  return (
    <CollapsibleContent
      data-slot="trace-collapsible-content"
      className={cn(
        textVariants({ size: "caption" }),
        "flex min-w-0 flex-col gap-2 pt-1 pb-2 pl-6 text-muted-foreground",
        className
      )}
      {...props}
    />
  );
}

export {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  type TraceStatus,
  TraceTitle,
};
