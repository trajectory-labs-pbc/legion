import { useQuery } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { Ask } from "@/upstream/contract";

export type { Ask } from "@/upstream/contract";

/** A project document as its read view draws it: its name, its Markdown and its open asks. */
export interface DocumentForReading {
  readonly name: string;
  readonly markdown: string;
  /** The open asks on the document that no typed block of it hosts; a block draws its own. */
  readonly asks: readonly Ask[];
}

export type DocumentRead =
  | { readonly state: "loading" }
  | { readonly state: "error"; readonly retry: () => void }
  | { readonly state: "ready"; readonly data: DocumentForReading };

/**
 * A project document's text and open asks, read under upstream's own keys, so the live event
 * feed that refreshes the editor refreshes the read view too.
 */
export function useDocumentRead(project: string, slug: string): DocumentRead {
  const artifact = useQuery({
    queryKey: ["artifact-ref", `${project}/${slug}`],
    queryFn: () => api.getProjectArtifact(project, slug),
  });
  const id = artifact.data?.id;
  const text = useQuery({
    enabled: id !== undefined,
    queryKey: ["artifact", id, "text"],
    queryFn: () => api.getArtifactText(id ?? ""),
  });
  const asks = useQuery({
    enabled: id !== undefined,
    queryKey: ["artifact", id, "asks"],
    queryFn: () => api.listArtifactAsks(id ?? ""),
  });
  if (artifact.isError || text.isError) {
    return {
      state: "error",
      retry: () => {
        void artifact.refetch();
        void text.refetch();
      },
    };
  }
  if (artifact.data === undefined || text.data === undefined) return { state: "loading" };
  return {
    state: "ready",
    data: {
      name: artifact.data.name,
      markdown: text.data.markdown,
      asks: (asks.data ?? []).filter((ask) => ask.state === "open" && ask.block_id === null),
    },
  };
}
