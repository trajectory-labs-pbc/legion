import type { ComponentProps, ReactNode } from "react";

import { RecordHeader } from "#registry/legion/blocks/record-header";
import { cn } from "#registry/legion/lib/utils";
import { Skeleton } from "#registry/legion/ui/skeleton";
import { RecordView } from "./record-view";

const VIEWS = [0, 1, 2, 3];
const FACTS = [0, 1, 2, 3, 4];
const LINES = ["w-2/5", "w-full", "w-11/12", "w-4/5", "w-3/5"];

/** A record while it loads (ES4): its frame and its breadcrumb at once, and with `boxes` still
 *  boxes where its title, its views, its facts and its body will be. */
function RecordSkeleton({
  label,
  breadcrumb = " ",
  boxes,
  panelWidth,
}: {
  /** What loads, for a screen reader, such as "Loading ACME-1". */
  label: string;
  breadcrumb?: ReactNode;
  /** Whether the wait is long enough to draw boxes (ES7). */
  boxes: boolean;
  panelWidth?: ComponentProps<typeof RecordView>["panelWidth"];
}) {
  return (
    <div aria-busy="true" className="contents" data-slot="record-skeleton" role="status">
      <RecordView
        header={
          <RecordHeader
            breadcrumb={breadcrumb}
            title={
              <>
                <span className="sr-only">{label}</span>
                <span className="flex h-lh w-96 max-w-full items-center">
                  {boxes ? <Skeleton className="h-6 w-full" /> : null}
                </span>
              </>
            }
            views={
              <div className="flex h-control-sm items-center gap-4 pb-2">
                {boxes ? VIEWS.map((view) => <Skeleton className="h-4 w-16" key={view} />) : null}
              </div>
            }
          />
        }
        panel={
          <div className="flex gap-4 px-6 py-4 lg:flex-col lg:px-3">
            {boxes ? FACTS.map((fact) => <Skeleton className="h-4 w-1/2" key={fact} />) : null}
          </div>
        }
        {...(panelWidth === undefined ? {} : { panelWidth })}
      >
        <div className="flex flex-col gap-4">
          {boxes
            ? LINES.map((width) => <Skeleton className={cn("h-4", width)} key={width} />)
            : null}
        </div>
      </RecordView>
    </div>
  );
}

export { RecordSkeleton };
