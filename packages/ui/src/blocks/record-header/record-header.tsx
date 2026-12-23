import type { ReactNode } from "react";

import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { recordColumnClass } from "#registry/legion/lib/record-column";
import { headingVariants } from "#registry/legion/lib/typography";
import { cn, isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A record's header (IV4, IV5). With a breadcrumb: a 44 px bar with the breadcrumb at the left and
 *  `end` at the right, then the title under it. Without one, as in a peek: the title in the bar,
 *  with `end` beside it. The title is the surface's title at 20 px and wraps, never truncating.
 *  Facts go in the properties panel, not in more rows here. */
function RecordHeader({
  breadcrumb,
  title,
  leading,
  end,
  note,
  views,
}: {
  /** The way back to the list, a `Breadcrumb`. */
  breadcrumb?: ReactNode;
  /** The record's name: the page's h1, or a peek's h2. */
  title: ReactNode;
  /** The record's glyph before the title, outside its name. */
  leading?: ReactNode;
  /** The record's actions and its menu, at the right of the bar. */
  end?: ReactNode;
  /** A line under the title and outside its name, such as why the title was not saved. Only under a
   *  breadcrumb. */
  note?: ReactNode;
  /** The record's views, as links on the line under the title. Only under a breadcrumb. */
  views?: ReactNode;
}) {
  const heading = (
    <div className="flex min-w-0 items-start gap-2">
      {isDrawn(leading) ? (
        // One title line high, so the glyph centres on the title's first line.
        <span className={cn(headingVariants({ size: "page" }), "flex h-lh shrink-0 items-center")}>
          {leading}
        </span>
      ) : null}
      <SurfaceTitle className="min-w-0" size="page">
        {title}
      </SurfaceTitle>
    </div>
  );
  const endPart = isDrawn(end) ? <div className={headerEndClass}>{end}</div> : null;
  if (!isDrawn(breadcrumb)) {
    return (
      // The bar grows with a title that wraps; its controls stay on the first line.
      <header
        className={cn(headerBarClass, "h-auto min-h-bar items-start py-2")}
        data-slot="record-header"
      >
        {heading}
        {endPart}
      </header>
    );
  }
  return (
    <header className="flex shrink-0 flex-col" data-slot="record-header">
      <div className={headerBarClass}>
        <div className="min-w-0">{breadcrumb}</div>
        {endPart}
      </div>
      <div className={isDrawn(views) ? "border-b border-border" : undefined}>
        <div className={cn(recordColumnClass, "pt-6", !isDrawn(views) && "pb-3")}>
          {heading}
          {note}
          {isDrawn(views) ? <div className="mt-4">{views}</div> : null}
        </div>
      </div>
    </header>
  );
}

export { RecordHeader };
