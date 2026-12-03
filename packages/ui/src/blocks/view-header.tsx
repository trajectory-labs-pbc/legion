import type { ReactNode } from "react";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { Count } from "#registry/legion/ui/count";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A view's one header row, 44 px with a line under it (FR3): at the left the frame's control, the
 *  title, its count, the view's tabs and its controls; at the right the view's controls. With `endWraps`, below
 *  768 px `end` takes a full-width line of its own under the row, as the same elements. With
 *  `titleHidden`, the h1 is read out and not drawn, as where the first tab names the page. */
function ViewHeader({
  title,
  titleHidden = false,
  count,
  start,
  tabs,
  controls,
  end,
  endWraps = false,
}: {
  /** The page's title, its h1. */
  title: ReactNode;
  titleHidden?: boolean;
  /** The view's row count; none at zero. */
  count?: number;
  /** The frame's control before the title, such as Show sidebar. */
  start?: ReactNode;
  tabs?: ReactNode;
  /** The view's own controls after the tabs, such as its Filter and Display buttons. */
  controls?: ReactNode;
  end?: ReactNode;
  endWraps?: boolean;
}) {
  return (
    <header
      className={cn(headerBarClass, endWraps && "max-md:h-auto max-md:flex-wrap max-md:pb-2")}
      data-slot="view-header"
    >
      {start}
      <SurfaceTitle className={cn("truncate", titleHidden && "sr-only")} size="group">
        {title}
      </SurfaceTitle>
      {count === undefined ? null : <Count value={count} />}
      {isDrawn(tabs) ? (
        <div
          className={cn(
            "-mx-1 flex min-w-0 items-center gap-1 overflow-x-clip px-1",
            endWraps && "max-md:min-h-11"
          )}
        >
          {tabs}
        </div>
      ) : null}
      {isDrawn(controls) ? <div className="flex min-w-0 items-center gap-1">{controls}</div> : null}
      {isDrawn(end) ? (
        <div className={cn(headerEndClass, endWraps && "max-md:ml-0 max-md:basis-full")}>{end}</div>
      ) : null}
    </header>
  );
}

export { ViewHeader };
