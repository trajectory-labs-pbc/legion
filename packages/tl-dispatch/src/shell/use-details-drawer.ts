import { type MarginDrawer, useMarginDrawerState } from "@/upstream/shell";

/**
 * The issue frame's Details drawer, open for one issue: opening another issue closes it. None
 * outside the issue frame.
 */
export function useDetailsDrawer(
  issueFrame: boolean,
  issueKey: string | undefined
): MarginDrawer | undefined {
  const drawer = useMarginDrawerState(issueKey);
  return issueFrame ? drawer : undefined;
}
