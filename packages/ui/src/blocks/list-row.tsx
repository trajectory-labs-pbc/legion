import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";

interface ListRowProps extends Omit<ComponentProps<"div">, "children" | "title"> {
  /** Line one, at weight 500; it truncates. */
  title: ReactNode;
  /** Line two, muted. With it the row has two lines and is 56 px; without it, one line and 36 px. */
  description?: ReactNode;
  /** The row's glyph at its left; on two lines, an avatar or a glyph in `ListRowDisc`. */
  leading?: ReactNode;
  /** The selection box: it takes the leading part's place while the pointer is near the row's left
   *  edge, while the focus is in the row, and while `selecting` (LR6). It sits beside the row's content, not in it, so its click
   *  and its keys never reach the content; a list's key handlers ignore events from inside it
   *  (`[data-slot=list-row-select]`). */
  select?: ReactNode;
  /** A selection exists in the list, so each row shows its box. */
  selecting?: boolean;
  /** At the right of line one: the properties, the unread dot, the time. */
  end?: ReactNode;
  /** At the right of line two. */
  descriptionEnd?: ReactNode;
  /** At the row's right, outside its content and centred on its height: a control and what it
   *  needs beside it, such as the time. It sits above the content's click area, so the pointer
   *  reaches it. */
  trailing?: ReactNode;
  /** The row's content, which the whole row opens: a link or a button (LR4). */
  render?: useRender.RenderProp;
  /** Whether the list's one highlight is on this row (LR3). A list that passes it fills a row
   *  from the highlight alone, so the pointer, which moves the highlight, never fills a second
   *  row; a row with no `highlighted` fills under the pointer itself. */
  highlighted?: boolean;
}

const TITLE = cn(textVariants({ weight: "medium" }), "min-w-0 truncate");

/** The row's current fill (LR3), for a part drawn over it, such as an avatar's badge (GP5):
 *  `bg-card` at rest, `bg-secondary` highlighted (or hovered, on a row that fills under the
 *  pointer itself), `bg-row-selected` open or selected. */
const rowFillClass =
  "bg-card group-data-pointer-fill/list-row:group-hover/list-row:not-group-aria-[current]/list-row:not-group-data-selected/list-row:bg-secondary group-data-highlighted/list-row:not-group-aria-[current]/list-row:not-group-data-selected/list-row:bg-secondary group-aria-[current]/list-row:bg-row-selected group-data-selected/list-row:bg-row-selected";
const DESCRIPTION = cn(textVariants({ size: "caption", tone: "muted" }), "min-w-0 truncate");

/** One line of a row: its text, which truncates, and what sits at its right. */
function Line({ className, text, end }: { className: string; text: ReactNode; end: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className={className}>{text}</span>
      {isDrawn(end) ? (
        <span className="ml-auto flex shrink-0 items-center gap-2">{end}</span>
      ) : null}
    </span>
  );
}

/** A list's row: one line at 36 px, or two at 56 px, and no edge or card around it (LR1, SU3). It
 *  holds itself the inset in from its column's edges and pads its ends by the row padding, so its
 *  first glyph or text sits at the gutter, and its marks are fills with 6 px corners inside the
 *  inset (GP2, GP5). Its leading part is a slot of one width, 16 px on one line and 36 px on two,
 *  its content at the slot's start, so a glyph starts at the gutter on either (LR2). The caller marks it (LR3): `highlighted` is `bg-secondary`; open in a pane or a peek
 *  (`aria-current`) and selected (`data-selected`) are `bg-row-selected`, which a highlight or the
 *  pointer keeps. With `render` and no `highlighted`, the row also fills under the pointer.
 *  `aria-selected` marks a row that is an option. */
function ListRow({
  title,
  description,
  leading,
  select,
  selecting = false,
  end,
  descriptionEnd,
  trailing,
  render,
  highlighted,
  className,
  ...props
}: ListRowProps) {
  const twoLines = isDrawn(description);
  const pointerFill = render !== undefined && highlighted === undefined;
  const content = useRender({
    defaultTagName: "div",
    render,
    props: {
      "data-slot": "list-row-content",
      // Its click area and its focus outline cover the row; the outline is inside it (FO2).
      className:
        "flex min-w-0 flex-1 flex-col justify-center text-left outline-none before:absolute before:inset-0 before:rounded-md focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-focus",
      children: (
        <>
          <Line className={TITLE} end={end} text={title} />
          {twoLines ? (
            <Line className={DESCRIPTION} end={descriptionEnd} text={description} />
          ) : null}
        </>
      ),
    },
  });
  const hasLeading = isDrawn(leading);
  const hasSelect = isDrawn(select);
  return (
    // Its own layer, so its left edge's lift stays under a sticky group header.
    <div
      className={cn(
        "group/list-row relative isolate mx-inset flex min-w-0 shrink-0 items-stretch gap-2 rounded-md px-row-pad",
        twoLines ? "h-list-row-2" : "h-list-row-1",
        "data-highlighted:not-aria-[current]:not-data-selected:bg-secondary aria-[current]:bg-row-selected data-selected:bg-row-selected",
        pointerFill && "hover:not-aria-[current]:not-data-selected:bg-secondary",
        className
      )}
      data-highlighted={highlighted === true ? "" : undefined}
      data-pointer-fill={pointerFill ? "" : undefined}
      data-selecting={selecting ? "" : undefined}
      data-slot="list-row"
      {...props}
    >
      {hasLeading || hasSelect ? (
        // The row's left edge, padding included: the pointer on it shows the box.
        <span
          className={cn(
            "group/list-row-start relative z-10 -ml-row-pad box-content grid shrink-0 items-center justify-items-start pl-row-pad *:col-start-1 *:row-start-1",
            twoLines ? "w-9" : "w-4"
          )}
        >
          {hasLeading ? (
            <span
              className={cn(
                "flex",
                hasSelect &&
                  "group-hover/list-row-start:invisible group-focus-within/list-row:invisible group-data-selecting/list-row:invisible"
              )}
            >
              {leading}
            </span>
          ) : null}
          {hasSelect ? (
            <span
              className="invisible flex group-hover/list-row-start:visible group-focus-within/list-row:visible group-data-selecting/list-row:visible"
              data-slot="list-row-select"
            >
              {select}
            </span>
          ) : null}
        </span>
      ) : null}
      {content}
      {isDrawn(trailing) ? (
        <span className="relative flex shrink-0 items-center gap-2">{trailing}</span>
      ) : null}
    </div>
  );
}

/** A glyph in a quiet disc, a two-line row's leading part when it has no avatar: 36 px, the
 *  avatar's size and fill, so every leading part of a two-line list is the same (LR2). */
function ListRowDisc({ children }: { children: ReactNode }) {
  return (
    <span
      data-slot="list-row-disc"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-avatar text-muted-foreground"
    >
      {children}
    </span>
  );
}

export { ListRow, ListRowDisc, type ListRowProps, rowFillClass };
