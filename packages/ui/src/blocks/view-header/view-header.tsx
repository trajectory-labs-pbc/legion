import type { ReactNode } from "react";
import { Count } from "#registry/legion/components/value/count";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A view's one header row, 44 px with a line under it (FR3): at the left the frame's control, the
 *  title, its count and the view's tabs; at the right the view's controls. With `endWraps`, below
 *  768 px `end` takes a full-width line of its own under the row, as the same elements. */
function ViewHeader({
  title,
  count,
  start,
  tabs,
  end,
  endWraps = false,
}: {
  /** The page's title, its h1. */
  title: ReactNode;
  /** The view's row count; none at zero. */
  count?: number;
  /** The frame's control before the title, such as Show sidebar. */
  start?: ReactNode;
  tabs?: ReactNode;
  end?: ReactNode;
  endWraps?: boolean;
}) {
  return (
    <header
      className={cn(headerBarClass, endWraps && "max-md:h-auto max-md:flex-wrap max-md:pb-2")}
      data-slot="view-header"
    >
      {start}
      <SurfaceTitle className="truncate" size="group">
        {title}
      </SurfaceTitle>
      {count === undefined ? null : <Count value={count} />}
      {isDrawn(tabs) ? (
        <div
          className={cn(
            "flex min-w-0 items-center gap-1 overflow-hidden",
            endWraps && "max-md:min-h-11"
          )}
        >
          {tabs}
        </div>
      ) : null}
      {isDrawn(end) ? (
        <div className={cn(headerEndClass, endWraps && "max-md:ml-0 max-md:basis-full")}>{end}</div>
      ) : null}
    </header>
  );
}

export { ViewHeader };
