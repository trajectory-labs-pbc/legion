import { useLayoutEffect, useSyncExternalStore } from "react";
import { blockFoldsOf } from "./block-folds";
import { useHighlightTerm } from "./highlight-term";
import type { PartsEntry } from "./parts-slot";
import { useVisit } from "./visit";

/** Keeps an editor's collapsed blocks for the visit, opens `?q=` matches, and gives `z`. */
export function useBlockFolds(
  entry: PartsEntry,
  artifactId: string
): { toggleFolds?: { label: string; run: () => void } } {
  const folds = blockFoldsOf(entry.editor.view);
  // The visit's choices are new ones once the visits are forgotten.
  const visit = useVisit(artifactId).blockFolds;
  const term = useHighlightTerm();
  useLayoutEffect(() => {
    folds.attach(visit);
    folds.query(term);
  }, [folds, visit, term]);

  const shown = useSyncExternalStore(folds.subscribe, folds.shown);
  if (shown === "none") return {};
  return {
    toggleFolds: { label: shown === "open" ? "Collapse all" : "Expand all", run: folds.toggleAll },
  };
}
