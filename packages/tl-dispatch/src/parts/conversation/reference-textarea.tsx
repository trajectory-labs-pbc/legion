import { Textarea } from "@legion/ui/components/textarea";
import { type ReactNode, type SyntheticEvent, useId, useRef } from "react";

import { listKeys } from "@/data/list-keys";
import type { ReferenceDraft } from "@/data/reference-draft";

import { referenceList, usePlacedCaret } from "./reference-list";

/**
 * A note field's reference picker: the list `@`, `#` or `[[` opens, to draw above the field, and
 * the field's props. The field keeps the focus as the list's combobox, its arrows, Enter, Tab and
 * Escape the list's while it is open. A key held with a modifier stays the field's, for a command
 * to take.
 */
export function useReferenceField(draft: ReferenceDraft) {
  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  usePlacedCaret(field, draft.caret.placed, draft.caret.follow);
  const list = referenceList(draft.references, listId);
  const follow = (event: SyntheticEvent<HTMLTextAreaElement>) =>
    draft.caret.follow(event.currentTarget.selectionStart);
  return {
    list: list?.element,
    field: {
      "aria-activedescendant": list?.activeId,
      "aria-autocomplete": "list" as const,
      "aria-controls": list?.id,
      "aria-expanded": list !== undefined,
      onChange: (event: SyntheticEvent<HTMLTextAreaElement>) => {
        draft.setText(event.currentTarget.value);
        follow(event);
      },
      onClick: follow,
      onKeyDown: listKeys(draft.press),
      onKeyUp: follow,
      ref: field,
      role: "combobox" as const,
      value: draft.text,
    },
  };
}

/** A note field with the composer's reference picker, its list opening above it. */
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
  const { list, field } = useReferenceField(draft);
  return (
    <div className="relative">
      {list}
      <Textarea
        {...field}
        aria-describedby={describedBy}
        aria-label={label}
        disabled={disabled}
        maxLength={maxLength}
        placeholder={label}
      />
    </div>
  );
}
