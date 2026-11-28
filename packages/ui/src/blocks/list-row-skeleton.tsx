import { cn } from "cn";

import { Skeleton } from "#registry/legion/ui/skeleton";

/** `ListRow`'s skeleton form (ES4): a still row of the same height, inset and padding, with a box
 *  in the leading slot (16 px for one line, 36 px for two) and one for each line and its end. */
function ListRowSkeleton({ lines = 1 }: { lines?: 1 | 2 }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "mx-inset flex shrink-0 items-center gap-2 px-row-pad",
        lines === 2 ? "h-list-row-2" : "h-list-row-1"
      )}
      data-slot="list-row-skeleton"
    >
      <Skeleton className={cn("shrink-0 rounded-full", lines === 2 ? "size-9" : "size-4")} />
      {lines === 2 ? (
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-2/5" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="ml-auto h-3 w-6" />
          </div>
        </div>
      ) : (
        <>
          <Skeleton className="h-3 w-2/5" />
          <Skeleton className="ml-auto h-3 w-8" />
        </>
      )}
    </div>
  );
}

/** A group header's skeleton form (ES4): the same 36 px band, with its name still where the
 *  name draws, so a grouped list's rows land under it where they draw. */
function GroupHeaderSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex h-list-row-1 shrink-0 items-center gap-2 bg-muted px-gutter"
      data-slot="group-header-skeleton"
    >
      <span className="w-4 shrink-0" />
      {/* A skeleton's own fill is the band's, so the name takes the avatar fill to show on it. */}
      <Skeleton className="h-3 w-20 bg-avatar" />
    </div>
  );
}

export { GroupHeaderSkeleton, ListRowSkeleton };
