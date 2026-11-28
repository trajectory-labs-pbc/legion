import type { ReactNode } from "react";

import { useHeaderStart } from "#registry/legion/lib/header-start";
import { headerBarClass, headerEndClass } from "#registry/legion/lib/header-styles";
import { isDrawn } from "#registry/legion/lib/utils";
import { Skeleton } from "#registry/legion/ui/skeleton";

/** A record's header (IV4): one 44 px bar, the only part of the page that does not scroll (FR4).
 *  The frame's control (`HeaderStartContext`), then the breadcrumb, the way back, which ends at
 *  the record's list; `end` holds the record's actions at the right. The record's title is not
 *  here: it is the first block of the text box. */
function RecordHeader({ breadcrumb, end }: { breadcrumb: ReactNode; end?: ReactNode }) {
  return (
    <header className={headerBarClass} data-slot="record-header">
      {useHeaderStart()}
      <div className="min-w-0">{breadcrumb}</div>
      {isDrawn(end) ? <div className={headerEndClass}>{end}</div> : null}
    </header>
  );
}

/** A record's page while the record loads (ES4): the bar with the frame's control and a still
 *  breadcrumb, and a still title where the text box draws the title. No rows: the body is not
 *  known yet. */
function RecordHeaderSkeleton() {
  return (
    <div className="flex shrink-0 flex-col" data-slot="record-header-skeleton">
      <div className={headerBarClass}>
        {useHeaderStart()}
        <Skeleton className="h-3 w-40" />
      </div>
      <div className="px-gutter py-6">
        <div className="mx-auto w-full max-w-180">
          <Skeleton className="h-5 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export { RecordHeader, RecordHeaderSkeleton };
