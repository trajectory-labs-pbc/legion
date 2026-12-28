import { useMemo, useState } from "react";
import type { MarginDrawer, MarginDrawerPage } from "@/upstream/shell";

/**
 * The drawer of an issue page, open for one issue: opening another issue closes it. It is Details
 * in upstream's issue frame, and the comments on the fork's page. None while not `enabled`.
 */
export function useDetailsDrawer(
  enabled: boolean,
  issueKey: string | undefined
): MarginDrawer | undefined {
  const [openFor, setOpenFor] = useState<string | undefined>(undefined);
  if (openFor !== undefined && openFor !== issueKey) setOpenFor(undefined);
  const [page, setPage] = useState<MarginDrawerPage | undefined>(undefined);
  return useMemo(
    () =>
      enabled
        ? {
            open: openFor !== undefined && openFor === issueKey,
            page,
            setOpen: (open: boolean) => setOpenFor(open ? issueKey : undefined),
            setPage,
          }
        : undefined,
    [enabled, issueKey, openFor, page]
  );
}
