import { cn } from "cn";
import type { ReactNode } from "react";

import { useHeaderStart } from "#registry/legion/lib/header-start";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import {
  recordBodyClass,
  recordFrameClass,
  recordOutlineClass,
  recordOutlineFrameClass,
  recordPanelColumnClass,
} from "#registry/legion/lib/record-frame";
import { textBoxCentred, textBoxClass } from "#registry/legion/lib/typography";
import { isDrawn } from "#registry/legion/lib/utils";
import { Skeleton } from "#registry/legion/ui/skeleton";

/** A record's header (IV4): one 44 px bar, the only part of the page that does not scroll (FR4).
 *  The frame's control (`HeaderStartContext`), then the breadcrumb, the way back, which ends at
 *  the record's list and names the record once its title has scrolled away; `end` holds the
 *  record's actions at the right. The title itself is the first block of the text box. */
function RecordHeader({ breadcrumb, end }: { breadcrumb: ReactNode; end?: ReactNode }) {
  return (
    <header className={headerBarClass} data-slot="record-header">
      {useHeaderStart()}
      <div className="min-w-0">{breadcrumb}</div>
      {isDrawn(end) ? <div className={headerEndClass}>{end}</div> : null}
    </header>
  );
}

/** A record's page while the record loads (ES4), in `RecordView`'s own frame: the bar with the
 *  frame's control and a still breadcrumb, and a still title on the text box's measure, with the
 *  panel's column or the outline's width beside it (`side`), so the title does not move when the
 *  record lands. No rows: the body is not known yet. It lives beside the header, not in
 *  `RecordView`, so the first paint loads the frame's classes and not the view. */
function RecordFrameSkeleton({ side }: { side?: "panel" | "outline" }) {
  return (
    <div
      className={cn(recordFrameClass, side === "outline" && recordOutlineFrameClass)}
      data-slot="record-frame-skeleton"
    >
      <div className={cn(headerBarClass, "col-start-1 row-start-1")}>
        {useHeaderStart()}
        <Skeleton className="h-3 w-40" />
      </div>
      {side === "panel" ? (
        <div className={cn("hidden lg:block", recordPanelColumnClass)} data-slot="panel-skeleton" />
      ) : null}
      <div className={recordBodyClass}>
        <div className={cn(textBoxClass, textBoxCentred, "flex-1")}>
          <Skeleton className="h-5 w-2/3" />
        </div>
        {side === "outline" ? (
          <div className={recordOutlineClass} data-slot="outline-skeleton" />
        ) : null}
      </div>
    </div>
  );
}

export { RecordFrameSkeleton, RecordHeader };
