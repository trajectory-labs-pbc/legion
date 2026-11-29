import { AGENT_LIST_REFILLING } from "@/upstream/api";
import { type RefPicker, useRefPicker } from "@/upstream/data-hooks";
import {
  applyInsertion,
  dispatchWritingBox,
  REF_PICKER_PARTS_WORDS,
  REF_PICKER_PARTY_WORDS,
  REF_PICKER_WORDS,
} from "@/upstream/logic/refs";

/** A pick's new message and where its caret goes. */
export interface Edit {
  readonly text: string;
  readonly caret: number;
}

/** One row of the reference list: its words, where or what it is, its kind's heading, and the
 *  words of the control that lists its parts, for a row that holds any. */
export interface ReferenceRow {
  readonly id: string;
  readonly label: string;
  readonly detail: string | undefined;
  readonly group: string;
  readonly parts: string | undefined;
}

/** A line the list shows under its rows, and whether it says something failed. */
export interface ReferenceNote {
  readonly text: string;
  readonly danger: boolean;
}

/** The line under the live composer, upstream's own: how each door opens, and that a pick here
 *  tells nobody, since the message goes to this agent alone. */
export const REFERENCE_HINT = dispatchWritingBox("agent-live-composer", "agent-message").hint;

/** Every row of the picker in the order the reader moves through them, under its kind's heading. */
export function referenceRows(picker: Pick<RefPicker, "groups">): ReferenceRow[] {
  return picker.groups.flatMap((group) =>
    group.rows.map((row) => ({
      id: row.id,
      label: row.label,
      detail: row.detail === "" ? undefined : row.detail,
      group: group.heading,
      parts: row.parts === undefined ? undefined : REF_PICKER_PARTS_WORDS[row.parts.kind].control,
    }))
  );
}

/**
 * The lines under the rows, by upstream's rule (`RefPickerNotes`): what two more letters will
 * search, that an opened row holds no parts, where the agent list stands, and what the list is
 * while it holds no rows. While the agent list refills or cannot be read, the list never says
 * that nothing matches, since an agent might.
 */
export function referenceNotes(
  picker: Pick<RefPicker, "instruction" | "partsNote" | "parties" | "state">
): ReferenceNote[] {
  const notes: ReferenceNote[] = [];
  if (picker.instruction !== undefined) notes.push({ text: picker.instruction, danger: false });
  if (picker.partsNote !== undefined) notes.push({ text: picker.partsNote, danger: false });
  if (picker.parties === "refilling") notes.push({ text: AGENT_LIST_REFILLING, danger: false });
  if (picker.parties === "loading") {
    notes.push({ text: REF_PICKER_PARTY_WORDS.loading, danger: false });
  }
  if (picker.parties === "unreachable") {
    notes.push({ text: REF_PICKER_PARTY_WORDS.unreachable, danger: true });
  }
  const partiesUnknown = picker.parties === "refilling" || picker.parties === "unreachable";
  if (picker.state === "rows" || (picker.state === "empty" && partiesUnknown)) return notes;
  notes.push({ text: REF_PICKER_WORDS[picker.state], danger: picker.state === "unreachable" });
  return notes;
}

/**
 * The reference picker of the composer: upstream's picker over the message and its caret, which
 * opens on `@`, `#` or `[[` and lists every kind Dispatch holds. Its keys are upstream's: the
 * arrows move, Enter or Tab picks, Escape closes, ArrowRight lists the highlighted row's parts and
 * ArrowLeft closes them. A pick of an agent or a role writes its mention; any other row, or a pick
 * inside a link's address, writes the bare address.
 */
export function useReferencePicker({ text, caret }: { text: string; caret: number }) {
  const picker = useRefPicker({ text, caret });
  const rows = referenceRows(picker);
  const at = (index: number) => rows[index]?.id;
  const active = rows.findIndex((row) => row.id === picker.activeId);
  return {
    open: picker.open,
    rows,
    active: Math.max(active, 0),
    notes: referenceNotes(picker),
    highlight: (index: number) => {
      const id = at(index);
      if (id !== undefined) picker.highlight(id);
    },
    openParts: (index: number) => {
      const id = at(index);
      if (id !== undefined) picker.openParts(id);
    },
    pick: (index: number): Edit | undefined => {
      const id = at(index);
      const insertion = id === undefined ? undefined : picker.take(id);
      return insertion === undefined ? undefined : applyInsertion(text, insertion);
    },
    /** Handles `key` for the open list, or gives back false for the box to handle it. */
    press: (key: string): Edit | boolean => {
      const result = picker.pressKey(key);
      if (result.action === "ignored") return false;
      return result.action === "took" ? applyInsertion(text, result.insertion) : true;
    },
  };
}
