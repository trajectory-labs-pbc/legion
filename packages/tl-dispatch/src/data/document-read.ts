import { queryOptions, useQuery } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { Ask } from "@/upstream/contract";
import { type Read, useRead } from "./read";

export type { Ask } from "@/upstream/contract";

/** A project document as its read view draws it: its name, its Markdown and its open asks. */
export interface DocumentForReading {
  readonly name: string;
  readonly markdown: string;
  /** The open asks on the document that no typed block of it hosts; a block draws its own. */
  readonly asks: readonly Ask[];
}

/**
 * A project document's text and open asks, read under upstream's own keys, so the live event
 * feed that refreshes the editor refreshes the read view too. Both reads go through `useRead`, so
 * a 403 or a 404 has no Retry (IE5).
 */
export function useDocumentRead(project: string, slug: string): Read<DocumentForReading> {
  const artifact = useRead(
    queryOptions({
      queryKey: ["artifact-ref", `${project}/${slug}`],
      queryFn: () => api.getProjectArtifact(project, slug),
    })
  );
  const id = artifact.state === "ready" ? artifact.data.id : undefined;
  const text = useRead(
    queryOptions({
      enabled: id !== undefined,
      queryKey: ["artifact", id, "text"],
      queryFn: () => api.getArtifactText(id ?? ""),
    })
  );
  const asks = useQuery({
    enabled: id !== undefined,
    queryKey: ["artifact", id, "asks"],
    queryFn: () => api.listArtifactAsks(id ?? ""),
  });
  if (artifact.state !== "ready") return artifact;
  if (text.state !== "ready") return text;
  return {
    state: "ready",
    data: {
      name: artifact.data.name,
      markdown: text.data.markdown,
      asks: (asks.data ?? []).filter((ask) => ask.state === "open" && ask.block_id === null),
    },
    refreshError: artifact.refreshError ?? text.refreshError,
  };
}
