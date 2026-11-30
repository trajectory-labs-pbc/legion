import type { ReactNode } from "react";

import type { PriorityItem } from "@/data/priority-list";
import { Peek } from "@/parts/record-list";
import { PriorityDescription } from "@/upstream/widgets/priority-description";
import { ReadingEditorProvider } from "@/upstream/widgets/reading-editor";
import { PriorityProperties } from "./details";

/** What the peek's description editor writes and keeps, which the list holds (`usePriorityWrites`). */
export interface DescriptionWrites {
  canWrite: boolean;
  /** The reader's texts kept beside the description while it shows another person's. */
  kept: readonly string[];
  keptMadeOn: (text: string) => string | undefined;
  onKeptChange: (texts: readonly string[]) => void;
  onSave: (next: string, from: string, on: string) => Promise<boolean>;
}

/**
 * The priority opened in a peek over the list (IV3), as upstream opens its row: its properties,
 * then its whole description in the documents' editor, which a writer writes in and every other
 * reader reads. The work under it is on its own page, which Open priority opens.
 */
export function PriorityListPeek({
  item,
  writes,
}: {
  item: PriorityItem;
  writes: DescriptionWrites;
}): ReactNode {
  const { priority } = item;
  return (
    <Peek
      context="Priority"
      open={{ label: "Open priority" }}
      properties={<PriorityProperties place={item.place} row={priority} stacked />}
      title={priority.title}
    >
      {/* Its editor in the read view's type, compact as the peek is. */}
      <ReadingEditorProvider size="compact">
        <PriorityDescription
          boxed={false}
          canWrite={writes.canWrite}
          description={priority.description}
          descriptionTree={priority.description_tree}
          descriptionTreeExact={priority.description_tree_exact}
          kept={writes.kept}
          keptMadeOn={writes.keptMadeOn}
          label={`Description of ${item.order}`}
          onKeptChange={writes.onKeptChange}
          onSave={writes.onSave}
        />
      </ReadingEditorProvider>
    </Peek>
  );
}
