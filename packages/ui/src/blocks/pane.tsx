import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { headingVariants, textBoxClass, textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { OverlayOutline, SurfaceTitle } from "#registry/legion/ui/heading";

/** A record's pane (IV3), the peek and the Inbox's reading pane alike: a column at the content
 *  panel's right, `bg-card` with a line at its left and no shadow. A 44 px bar with `context` at
 *  the left and `close` at the right; a body that scrolls, with the title (an h2), the properties
 *  from edge to edge and then `children` in the text box on the gutter (IV2); and, with `foot`, a 44 px foot bar with a
 *  line above it. The caller places the column, and fades it in on the part that mounts with it. */
function Pane({
  context,
  end,
  close,
  title,
  leading,
  properties,
  foot,
  textAtFoot = false,
  children,
  className,
  ...props
}: Omit<ComponentProps<"section">, "title"> & {
  /** What the record is, muted in the bar: its owner, its kind, its key. */
  context?: ReactNode;
  /** The record's actions, before `close`. */
  end?: ReactNode;
  /** The close button, at the bar's right. */
  close: ReactNode;
  /** The record's name. */
  title: ReactNode;
  /** The record's glyph before the title, outside its name. */
  leading?: ReactNode;
  /** A stacked `PropertiesPanel`, its rows from edge to edge. */
  properties?: ReactNode;
  /** The record's primary action and what goes with it, at the right. */
  foot?: ReactNode;
  /** `children` sit at the body's foot when they are shorter than it, as a chat's newest turn does. */
  textAtFoot?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      className={cn("flex min-h-0 flex-col border-l border-border bg-card", className)}
      data-slot="pane"
      {...props}
    >
      <div className={headerBarClass}>
        {isDrawn(context) ? (
          <span className={cn(textVariants({ tone: "muted" }), "min-w-0 truncate")}>{context}</span>
        ) : null}
        <div className={headerEndClass}>
          {end}
          {close}
        </div>
      </div>
      <OverlayOutline>
        <div
          className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto py-6"
          data-slot="pane-body"
        >
          <div className="flex min-w-0 items-start gap-2 px-gutter">
            {isDrawn(leading) ? (
              // One title line high, so the glyph centres on the title's first line.
              <span
                className={cn(headingVariants({ size: "page" }), "flex h-lh shrink-0 items-center")}
              >
                {leading}
              </span>
            ) : null}
            <SurfaceTitle className="min-w-0" size="page">
              {title}
            </SurfaceTitle>
          </div>
          {properties}
          {isDrawn(children) ? (
            <div
              className={cn(textBoxClass, "px-gutter", textAtFoot && "flex-1 justify-end")}
              data-slot="pane-text"
            >
              {children}
            </div>
          ) : null}
        </div>
      </OverlayOutline>
      {isDrawn(foot) ? (
        <div
          className="flex h-11 shrink-0 items-center justify-end gap-2 border-t border-border px-gutter"
          data-slot="pane-foot"
        >
          {foot}
        </div>
      ) : null}
    </section>
  );
}

export { Pane };
