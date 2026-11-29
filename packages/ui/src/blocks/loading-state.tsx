import type { ReactNode } from "react";

// Apart from states.tsx: a route's skeleton draws it at first paint, and the empty and error
// states load with the pages that draw them.

/** A view whose read is under way: still, with no spinner and no shimmer. `children` is the
 *  view's own placeholder, such as its rows or its frame; `label` is what a reader hears. The
 *  caller waits about 200 ms before it draws this (ES4), so a quick read draws none. */
function LoadingState({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div aria-label={label} className="w-full" data-slot="loading-state" role="status">
      {children}
    </div>
  );
}

export { LoadingState };
