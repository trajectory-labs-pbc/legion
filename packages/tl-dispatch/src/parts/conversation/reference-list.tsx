import { TriggerList, triggerRowId } from "@legion/ui/components/trigger-list";
import { type RefObject, useLayoutEffect } from "react";

import type { ReferenceDraft } from "@/data/reference-draft";

import type { ComposerList } from "./composer";

/** The key that lists a reference row's parts, as its control does (upstream's picker keys). */
export const PARTS_KEY = "Right arrow";

/** The reference picker's list above a box while `@`, `#` or `[[` holds it open, under the list
 *  id `id`, each row with the control that lists its parts where it holds any. */
export function referenceList(
  references: ReferenceDraft["references"],
  id: string
): ComposerList | undefined {
  if (!references.open) return undefined;
  return {
    id,
    activeId: references.rows.length === 0 ? undefined : triggerRowId(id, references.active),
    element: (
      <TriggerList
        active={references.active}
        id={id}
        label="References"
        notes={references.notes}
        onHighlight={references.highlight}
        onPick={references.pick}
        rows={references.rows.map((row, index) => ({
          id: row.id,
          label: row.label,
          description: row.detail,
          group: row.group,
          action:
            row.parts === undefined
              ? undefined
              : { label: row.parts, key: PARTS_KEY, onPress: () => references.openParts(index) },
        }))}
      />
    ),
  };
}

/** Puts the caret of `field` at `caret.at` after an edit the box did not type, such as a pick:
 *  only a new `caret.key` moves it. */
export function usePlacedCaret(
  field: RefObject<HTMLTextAreaElement | null>,
  caret: { readonly at: number; readonly key: number } | undefined,
  onCaret: ((caret: number) => void) | undefined
): void {
  const key = caret?.key;
  const at = caret?.at;
  useLayoutEffect(() => {
    if (key === undefined || at === undefined) return;
    field.current?.setSelectionRange(at, at);
    onCaret?.(at);
    // Only a new key moves the caret; `onCaret` is the caller's and changes with each render.
  }, [key]);
}
