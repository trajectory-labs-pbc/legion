import { Textarea } from "@legion/ui/components/textarea";
import { type ReactNode, type SyntheticEvent, useId, useRef } from "react";

import { listKeys } from "@/data/list-keys";
import type { ReferenceDraft } from "@/data/reference-draft";

import { referenceList, usePlacedCaret } from "./reference-list";

/**
 * A note field with the composer's reference picker: `@`, `#` or `[[` opens the list above it, and
 * the field keeps the focus as the list's combobox, its arrows, Enter, Tab and Escape the list's
 * while it is open. A key held with a modifier stays the field's, for a command to take.
 */
export function ReferenceTextarea({
  draft,
  label,
  describedBy,
  disabled,
  maxLength,
}: {
  draft: ReferenceDraft;
  label: string;
  describedBy?: string;
  disabled?: boolean;
  maxLength?: number;
}): ReactNode {
  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  usePlacedCaret(field, draft.caret.placed, draft.caret.follow);
  const list = referenceList(draft.references, listId);
  const follow = (event: SyntheticEvent<HTMLTextAreaElement>) =>
    draft.caret.follow(event.currentTarget.selectionStart);
  return (
    <div className="relative">
      {list?.element}
      <Textarea
        aria-activedescendant={list?.activeId}
        aria-autocomplete="list"
        aria-controls={list?.id}
        aria-describedby={describedBy}
        aria-expanded={list !== undefined}
        aria-label={label}
        disabled={disabled}
        maxLength={maxLength}
        onChange={(event) => {
          draft.setText(event.target.value);
          follow(event);
        }}
        onClick={follow}
        onKeyDown={listKeys(draft.press)}
        onKeyUp={follow}
        placeholder={label}
        ref={field}
        role="combobox"
        value={draft.text}
      />
    </div>
  );
}
