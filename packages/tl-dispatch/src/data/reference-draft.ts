import { useState } from "react";

import { type DraftPick, keptPicks, writtenPicks } from "./draft-picks";
import { type Edit, useReferencePicker } from "./reference-picker";

/**
 * A note box with the composer's reference picker, outside a conversation: the note as the box
 * shows it, the picks in it, where its caret is, and where a pick puts the caret next. `@`, `#` or
 * `[[` opens the picker; a pick writes its readable words, and `written` is the note with each
 * pick's Markdown in their place, which is what a write sends.
 */
export function useReferenceDraft({
  issueKey,
  project,
}: {
  issueKey?: string;
  project?: string;
} = {}) {
  const [text, setTextState] = useState("");
  const [picks, setPicks] = useState<readonly DraftPick[]>([]);
  const [caret, setCaret] = useState(0);
  // A pick's new caret, placed once the box holds the new text: a new key moves it.
  const [placed, setPlaced] = useState({ at: 0, key: 0 });
  const setText = (next: string, added?: DraftPick) => {
    setTextState(next);
    setPicks((held) => keptPicks(next, added === undefined ? held : [...held, added]));
  };
  const references = useReferencePicker({ text, caret, picks, issueKey, project });
  const write = (edit: Edit | undefined) => {
    if (edit === undefined) return;
    setText(edit.text, edit.pick);
    setPlaced((previous) => ({ at: edit.caret, key: previous.key + 1 }));
  };
  return {
    text,
    setText: (next: string) => setText(next),
    caret: { follow: setCaret, placed },
    references: {
      open: references.open,
      rows: references.rows,
      active: references.active,
      notes: references.notes,
      highlight: references.highlight,
      openParts: references.openParts,
      pick: (index: number) => write(references.pick(index)),
    },
    /** Whether the open list took `key`, which then never reaches the box's own keys. */
    press: (key: string): boolean => {
      const taken = references.press(key);
      if (typeof taken === "object") write(taken);
      return taken !== false;
    },
    /** The note as a write sends it: each pick's words as its Markdown. */
    written: () => writtenPicks(text, picks),
  };
}

export type ReferenceDraft = ReturnType<typeof useReferenceDraft>;
