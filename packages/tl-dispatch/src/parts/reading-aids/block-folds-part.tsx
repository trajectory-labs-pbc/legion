import { KbdSequence } from "@legion/ui/components/kbd";
import { useLayoutEffect, useMemo, useSyncExternalStore } from "react";

import { CommandButton } from "@/commands/command-button";
import { useCommandShortcut } from "@/commands/use-command";
import { useAddress } from "@/navigation/hooks";
import { firstHighlightTerm } from "@/upstream/editor/frame";

import { blockFoldsOf } from "./block-folds";
import type { PartsEntry } from "./parts-slot";
import { useVisit } from "./visit";

/** The page's `?q=` term, as upstream highlights it. */
function useHighlightTerm(): string | undefined {
  const { search } = useAddress();
  return useMemo(() => firstHighlightTerm(new URLSearchParams(search).get("q") ?? ""), [search]);
}

/** The `z` control, with its key: Collapse all while a block is open, else Expand all. */
export function FoldsControl() {
  const chips = useCommandShortcut("reading-aids.toggle-collapse");
  return (
    <span className="inline-flex items-center gap-1.5">
      <CommandButton commandId="reading-aids.toggle-collapse" size="xs" variant="ghost" />
      {chips === null ? null : <KbdSequence steps={chips} />}
    </span>
  );
}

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
