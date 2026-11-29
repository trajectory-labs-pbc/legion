import { useState } from "react";

import { type DraftPick, keptPicks, writtenPicks } from "./draft-picks";
import { type Edit, useReferencePicker } from "./reference-picker";

/** The box's text as the person reads it, and the picks in it. */
interface Shown {
  readonly text: string;
  readonly picks: readonly DraftPick[];
}

const EMPTY: Shown = { text: "", picks: [] };

/**
 * A note box with the composer's reference picker, outside a conversation: the note as the box
 * shows it, the picks in it, where its caret is, and where a pick puts the caret next. `@`, `#` or
 * `[[` opens the picker; a pick writes its readable words, and `written` is the note with each
 * pick's Markdown in their place, which is what a write sends.
 *
 * The written note is the box's own, or with `value` and `onChange` a store's, such as upstream's
 * answer draft. A written note the box did not write, such as a draft cleared by a send or kept
 * from an earlier visit, is shown as it is, with no picks.
 */
export function useReferenceDraft({
  issueKey,
  project,
  value,
  onChange,
}: {
  issueKey?: string;
  project?: string;
  value?: string;
  onChange?: (written: string) => void;
} = {}) {
  const [own, setOwn] = useState("");
  const written = value ?? own;
  const [held, setShown] = useState<Shown>(EMPTY);
  const stale = writtenPicks(held.text, held.picks) !== written;
  const shown: Shown = stale ? { text: written, picks: [] } : held;
  if (stale) setShown(shown);
  const [caret, setCaret] = useState(0);
  // A pick's new caret, placed once the box holds the new text: a new key moves it.
  const [placed, setPlaced] = useState({ at: 0, key: 0 });
  const setText = (next: string, added?: DraftPick) => {
    const picks = keptPicks(next, added === undefined ? shown.picks : [...shown.picks, added]);
    setShown({ text: next, picks });
    const note = writtenPicks(next, picks);
    if (onChange === undefined) setOwn(note);
    else onChange(note);
  };
  const references = useReferencePicker({
    text: shown.text,
    caret,
    picks: shown.picks,
    issueKey,
    project,
  });
  const write = (edit: Edit | undefined) => {
    if (edit === undefined) return;
    setText(edit.text, edit.pick);
    setPlaced((previous) => ({ at: edit.caret, key: previous.key + 1 }));
  };
  return {
    text: shown.text,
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
    written,
  };
}

export type ReferenceDraft = ReturnType<typeof useReferenceDraft>;
