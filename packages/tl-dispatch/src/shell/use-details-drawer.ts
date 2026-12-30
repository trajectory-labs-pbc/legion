import { type MarginDrawer, useMarginDrawerState } from "@/upstream/shell";

/**
 * The drawer of an issue page, open for one issue: opening another issue closes it. It is Details
 * in upstream's issue frame, and the comments on the fork's page. None while not `enabled`.
 */
export function useDetailsDrawer(
  enabled: boolean,
  issueKey: string | undefined
): MarginDrawer | undefined {
  const drawer = useMarginDrawerState(issueKey);
  return enabled ? drawer : undefined;
}
