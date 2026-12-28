import { type KeyboardEvent, useEffect, useRef } from "react";

import { cn } from "#registry/legion/lib/utils";

/** A text that edits in place, in its own type and place (IE2): a press turns it into its field,
 *  Enter or leaving the field saves, and Escape puts the text back. The caller holds the draft, so
 *  a key can open the field too. An empty text stays in its field, since it leaves nothing to
 *  press. */
function InlineEdit({
  label,
  value,
  editing,
  invalid = false,
  maxLength,
  onEditingChange,
  onChange,
  onSave,
  onDiscard,
  className,
}: {
  /** What the text is, such as "Issue title". */
  label: string;
  value: string;
  editing: boolean;
  invalid?: boolean;
  /** The longest text, in characters. */
  maxLength?: number;
  onEditingChange: (editing: boolean) => void;
  onChange: (value: string) => void;
  onSave: () => void;
  onDiscard: () => void;
  className?: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const discarded = useRef(false);
  useEffect(() => {
    if (!editing) return;
    discarded.current = false;
    field.current?.focus();
    field.current?.select();
  }, [editing]);
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // A key that ends an input method's composition is not the reader's.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key !== "Escape" && event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    discarded.current = event.key === "Escape";
    event.currentTarget.blur();
  };
  return editing || value.trim() === "" ? (
    <textarea
      aria-invalid={invalid}
      aria-label={label}
      className={cn(
        "-mx-1 block field-sizing-content w-full resize-none rounded-sm bg-transparent px-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
      data-slot="inline-edit-field"
      maxLength={maxLength}
      onBlur={() => {
        if (discarded.current) onDiscard();
        else onSave();
        onEditingChange(false);
      }}
      onChange={(event) => onChange(event.target.value.replaceAll("\n", " "))}
      onFocus={() => {
        if (!editing) onEditingChange(true);
      }}
      onKeyDown={onKeyDown}
      ref={field}
      rows={1}
      value={value}
    />
  ) : (
    <button
      className={cn(
        "-mx-1 cursor-text rounded-sm px-1 text-left wrap-anywhere hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className
      )}
      data-slot="inline-edit"
      onClick={() => onEditingChange(true)}
      type="button"
    >
      {value}
    </button>
  );
}

export { InlineEdit };
