import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import type { ReactNode } from "react";
import { useHeaderStart } from "#registry/legion/lib/header-start";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { textVariants } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A view's one header row, 44 px with a line under it (FR3): at the left the frame's control
 *  (`HeaderStartContext`), the title, its count and the view's tabs; at the right the view's
 *  controls. The title always shows, and no tab repeats it. When the row is too narrow, the title
 *  truncates first, then the tabs scroll sideways in their box; nothing is clipped, and the end
 *  never shrinks. */
function ViewHeader({
  title,
  count,
  tabs,
  end,
}: {
  /** The page's title, its h1: it names the set of views, and shows on each of them. */
  title: ReactNode;
  /** The number of rows the view lists, once its read is ready, zero included; a dashboard and a
   *  record pass none. */
  count?: number;
  /** The views, each a `HeaderTab`. */
  tabs?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <header className={headerBarClass} data-slot="view-header">
      {useHeaderStart()}
      {/* It gives up its width a hundred times faster than the tabs, so it truncates first. */}
      <SurfaceTitle className="min-w-0 shrink-100 truncate" size="group">
        {title}
      </SurfaceTitle>
      {count === undefined ? null : (
        <span
          className={cn(textVariants({ size: "caption", tone: "muted" }), "shrink-0 tabular-nums")}
          data-slot="count"
        >
          {count}
        </span>
      )}
      {isDrawn(tabs) ? (
        // The box keeps room for a tab's focus outline, which a scrolling box would cut, and the
        // header's full 44 px for a target an app draws around a 28 px tab.
        <div className="scrollbar-none -mx-1 -my-2 flex min-w-0 items-center gap-1 overflow-x-auto px-1 py-2">
          {tabs}
        </div>
      ) : null}
      {isDrawn(end) ? <div className={headerEndClass}>{end}</div> : null}
    </header>
  );
}

/** One of a view's tabs (FR3): a 28 px link at every width, `relative` so an app can draw a
 *  larger target around it, `bg-secondary` under the pointer and `bg-row-selected` while
 *  its view shows (`aria-current="page"`). A tab that starts its line takes `-ml-2`, so its label,
 *  not its fill, is on the gutter (GP2). `render` gives the link. */
function HeaderTab({ className, render, ...props }: useRender.ComponentProps<"a">) {
  return useRender({
    defaultTagName: "a",
    render,
    props: {
      "data-slot": "header-tab",
      className: cn(
        textVariants({ tone: "muted" }),
        "relative flex h-control-sm shrink-0 items-center rounded-md px-2 hover:bg-secondary hover:text-foreground aria-[current=page]:bg-row-selected aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      ),
      ...props,
    },
  });
}

export { HeaderTab, ViewHeader };
