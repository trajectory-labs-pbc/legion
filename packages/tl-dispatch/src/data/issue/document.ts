import { useInfiniteQuery } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { Version } from "@/upstream/contract";
import { type DocumentToolbar, pendingNotice } from "@/upstream/logic/document";

export type { DocumentToolbar };

/** Whether a document's edits are not reaching Dispatch, which its reader must know. A document that
 *  is connected, or connecting with nothing to send, says nothing. */
export const isUnsettled = ({ connection, pending }: DocumentToolbar): boolean =>
  connection === "offline" ||
  connection === "failed" ||
  pendingNotice(connection, pending) !== undefined;

/** The versions older than those the issue's read carries, and how to read more of them. */
export interface OlderVersions {
  readonly failed: boolean;
  readonly loading: boolean;
  readonly load: () => void;
}

/**
 * A document's versions, newest first. The issue's read carries the latest and the last reviewed;
 * the rest are read in upstream's pages, under its key, once `open`. `older` is undefined when
 * every version is listed.
 */
export function useDocumentVersions(
  { artifactId, versionCount, versions }: DocumentToolbar,
  open: boolean
): { versions: readonly Version[]; older: OlderVersions | undefined } {
  const query = useInfiniteQuery({
    enabled: open && versionCount !== undefined && versionCount > versions.length,
    queryKey: ["artifact", artifactId, "versions"],
    queryFn: ({ pageParam }) => api.listArtifactVersions(artifactId, pageParam),
    initialPageParam: 0,
    getNextPageParam: ({ items, offset, total }) => {
      const next = offset + (items?.length ?? 0);
      return next > offset && next < total ? next : undefined;
    },
  });
  if (versionCount === undefined || versionCount <= versions.length) {
    return { older: undefined, versions };
  }
  const byNumber = new Map(versions.map((version) => [version.number, version]));
  for (const page of query.data?.pages ?? []) {
    for (const version of page.items ?? []) byNumber.set(version.number, version);
  }
  const whole = query.data !== undefined && !query.hasNextPage;
  return {
    older: whole
      ? undefined
      : {
          failed: query.isError,
          load: () => void (query.data === undefined ? query.refetch() : query.fetchNextPage()),
          loading: query.isFetching,
        },
    versions: [...byNumber.values()].sort((a, b) => b.number - a.number),
  };
}
