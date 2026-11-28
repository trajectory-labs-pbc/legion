import { cn } from "cn";
import type { ReactNode } from "react";

import { headingVariants, textBoxCentred, textBoxClass } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { SurfaceTitle } from "#registry/legion/ui/heading";

/** A record's title as the first block of its text box (IV2, IV5): the page's h1 at 20 px, which
 *  wraps and never truncates, with the record's glyph before it, outside its name. It scrolls with
 *  the text. A conversation, whose turns are its own text box, draws it first too. */
function RecordTitle({ leading, children }: { leading?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-2" data-slot="record-title">
      {isDrawn(leading) ? (
        // One title line high, so the glyph centres on the title's first line.
        <span className={cn(headingVariants({ size: "page" }), "flex h-lh shrink-0 items-center")}>
          {leading}
        </span>
      ) : null}
      <SurfaceTitle className="min-w-0" size="page">
        {children}
      </SurfaceTitle>
    </div>
  );
}

/** A record's page (IV1): the header, the properties panel and the body. From 1024 px the panel is
 *  a 280 px column at the right, with a line at its left, from the top of the header to the
 *  bottom, and the header and the body are the main column. Below 1024 px the panel is under the
 *  header, with a line and a 12 px gap under it. The document's order is the header, the panel,
 *  then the body, so Tab follows the order in which they are drawn below 1024 px. The body and the
 *  panel each scroll on their own; only the header's bar stays (FR4). The body is the one text
 *  box, each block centred in the main column, the title its first block (IV2). It fills its flex
 *  column. */
function RecordView({
  header,
  title,
  leading,
  panel,
  aside,
  children,
}: {
  /** A `RecordHeader`. */
  header: ReactNode;
  /** The record's name, the page's h1; none while the record failed to load. */
  title?: ReactNode;
  /** The record's glyph before the title, outside its name. */
  leading?: ReactNode;
  /** A `PropertiesPanel`; none while the page hides it. */
  panel?: ReactNode;
  /** What stays beside the text as it scrolls, such as a document's outline; it shows itself
   *  only where it fits. */
  aside?: ReactNode;
  /** The body: the description, the record's children, its activity. */
  children: ReactNode;
}) {
  return (
    <div
      className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_minmax(0,1fr)]"
      data-slot="record-view"
    >
      <div className="row-start-1 min-w-0 lg:col-start-1">{header}</div>
      {isDrawn(panel) ? (
        <div
          className="row-start-2 min-w-0 max-lg:mb-3 max-lg:border-b max-lg:border-border lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:w-70 lg:overflow-y-auto lg:border-l lg:border-border"
          data-slot="record-view-panel"
        >
          {panel}
        </div>
      ) : null}
      <div
        className="row-start-3 flex min-h-0 min-w-0 gap-8 overflow-y-auto px-gutter py-6 lg:col-start-1 lg:row-start-2"
        data-slot="record-view-body"
      >
        <div className={cn(textBoxClass, textBoxCentred, "flex-1")} data-slot="record-view-text">
          {isDrawn(title) ? <RecordTitle leading={leading}>{title}</RecordTitle> : null}
          {children}
        </div>
        {aside}
      </div>
    </div>
  );
}

export { RecordTitle, RecordView };
