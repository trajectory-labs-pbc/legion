import type { ReactNode, Ref } from "react";

import { recordColumnClass } from "#registry/legion/lib/record-column";
import { cn, isDrawn } from "#registry/legion/lib/utils";

/** The panel's width beside the body: a record's facts, or facts and a column of comments. */
const PANEL_WIDTH = { facts: "lg:w-70", discussion: "lg:w-88" } as const;

/** A record's page (IV1): the header, the properties panel and the body. From 1024 px the panel is
 *  a column at the right, 280 px for facts or 352 px with
 *  comments, with a line at its left, from the top of the header to the
 *  bottom, and the header and the body are the main column. Below 1024 px the panel is under the
 *  header, with a line and a 12 px gap under it. The document's order is the header, the panel,
 *  then the body, so Tab follows the order in which they are drawn below 1024 px. From 1024 px
 *  the body and the panel each scroll on their own (FR18); below it the record scrolls as one. It fills its flex column. */
function RecordView({
  header,
  panel,
  panelWidth = "facts",
  bodyRef,
  children,
}: {
  /** A `RecordHeader`. */
  header: ReactNode;
  /** A `PropertiesPanel`; none while the page hides it. */
  panel?: ReactNode;
  panelWidth?: keyof typeof PANEL_WIDTH;
  /** The body, the scroller of its content from 1024 px. */
  bodyRef?: Ref<HTMLDivElement>;
  /** The body: the description, the record's children, its activity. */
  children: ReactNode;
}) {
  return (
    <div
      className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_auto_1fr] max-lg:overflow-y-auto lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[auto_minmax(0,1fr)]"
      data-slot="record-view"
    >
      <div className="row-start-1 min-w-0 lg:col-start-1">{header}</div>
      {isDrawn(panel) ? (
        <div
          className={cn(
            "row-start-2 min-w-0 max-lg:mb-3 max-lg:border-b max-lg:border-border lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:overflow-y-auto lg:border-l lg:border-border",
            PANEL_WIDTH[panelWidth]
          )}
          data-slot="record-view-panel"
        >
          {panel}
        </div>
      ) : null}
      <div
        className="row-start-3 min-h-0 min-w-0 lg:overflow-y-auto lg:col-start-1 lg:row-start-2"
        data-slot="record-view-body"
        ref={bodyRef}
      >
        <div className={cn(recordColumnClass, "pt-6 pb-16")}>{children}</div>
      </div>
    </div>
  );
}

export { RecordView };
