import { useCallback } from "react";

import { useLiveViews, useMountedLiveViews } from "@/upstream/data-hooks";

/**
 * The live views the shell keeps mounted, the one in front first among them, and the way to say
 * which one is in front: upstream's registry, which holds each view's draft and place too.
 */
export function useMountedConversations(): {
  mounted: readonly string[];
  show: (front: string | null) => void;
} {
  const views = useLiveViews();
  const show = useCallback((front: string | null) => views.show(front), [views]);
  return { mounted: useMountedLiveViews(), show };
}
