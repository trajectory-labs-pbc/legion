import { useEffect } from "react";
import { useAddress } from "@/navigation/hooks";
import { drawsMarkdown } from "@/navigation/page";
import { loadPanelParts, warmMarkdownRenderer } from "@/upstream/shell";

/** Runs `load` after the paint; a failed one is tried again, and shown, where its code is needed. */
function afterPaint(load: () => Promise<void>): () => void {
  const timer = setTimeout(() => void load().catch(() => undefined), 0);
  return () => clearTimeout(timer);
}

/** Loads ahead the code that upstream's pages draw Markdown and their panels with. */
export function useWarmCode(): void {
  const markdown = drawsMarkdown(useAddress().pathname);
  useEffect(() => (markdown ? afterPaint(warmMarkdownRenderer) : undefined), [markdown]);
  useEffect(() => afterPaint(loadPanelParts), []);
}
