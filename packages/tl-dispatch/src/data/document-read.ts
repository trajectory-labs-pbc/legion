import { queryOptions, useQuery } from "@tanstack/react-query";

import { api } from "@/upstream/api";
import type { Ask, DisplayTree } from "@/upstream/contract";
import { wordsOf } from "@/upstream/logic/refs";
import { type Read, useRead } from "./read";

export type { Ask, DisplayTree } from "@/upstream/contract";

/** A project document as its read view draws it: its name, its text and its open asks. */
export interface DocumentForReading {
  /** The document's id, which its text's references are read against. */
  readonly id: string;
  readonly name: string;
  readonly markdown: string;
  /** The tree the server read the text into; none from a server of the build before. */
  readonly tree: DisplayTree | undefined;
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
      id: artifact.data.id,
      name: artifact.data.name,
      markdown: text.data.markdown,
      tree: text.data.markdown_tree ?? undefined,
      asks: (asks.data ?? []).filter((ask) => ask.state === "open" && ask.block_id === null),
    },
    refreshError: artifact.refreshError ?? text.refreshError,
  };
}

/** One section of a stored text: its top-level blocks from one second-level heading to the next. */
export interface TreeSection {
  /** The section's heading, or undefined for the blocks before the first one. */
  readonly heading: string | undefined;
  /** The section as a text of its own, which keeps the tree's reading of every block. */
  readonly tree: DisplayTree;
  /** The section's words, as the server matches a quote against them. */
  readonly words: string;
}

const isTree = (value: unknown): value is DisplayTree =>
  typeof value === "object" && value !== null && typeof Reflect.get(value, "type") === "string";

const levelOf = (node: DisplayTree): unknown =>
  node.type === "heading" && typeof node.attrs === "object" && node.attrs !== null
    ? Reflect.get(node.attrs, "level")
    : undefined;

/** The words of a heading as a reader compares them: spaces run together, case aside. */
const sameWords = (a: string, b: string) =>
  a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * A stored text cut at each second-level heading, less an opening first-level heading that is
 * the record's title. The cut is of the tree the server read the whole text into, so a footnote
 * or a link whose definition is in another section keeps the reading the whole text gave it.
 */
export function treeSections(tree: DisplayTree, title: string): TreeSection[] {
  const blocks = Array.isArray(tree.content) ? tree.content.filter(isTree) : [];
  const first = blocks.at(0);
  const titled = first !== undefined && levelOf(first) === 1 && sameWords(wordsOf(first), title);
  const cut: { heading: string | undefined; blocks: DisplayTree[] }[] = [
    { heading: undefined, blocks: [] },
  ];
  for (const block of titled ? blocks.slice(1) : blocks) {
    if (levelOf(block) === 2) cut.push({ heading: wordsOf(block), blocks: [] });
    cut.at(-1)?.blocks.push(block);
  }
  return cut
    .filter((section) => section.blocks.length > 0)
    .map(({ heading, blocks: content }) => {
      const part: DisplayTree = { ...tree, content };
      return { heading, tree: part, words: wordsOf(part) };
    });
}
