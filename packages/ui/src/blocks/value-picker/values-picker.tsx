import { type ReactNode, useId, useState } from "react";

import { Text } from "#registry/legion/components/text";
import { cn } from "#registry/legion/lib/utils";
import { Button } from "#registry/legion/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "#registry/legion/ui/combobox";
import { valueTriggerClass } from "./value-trigger";

const sameWords = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();
const sameSet = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length && left.every((value) => right.includes(value));

/** Each value once, as it is first written: two that differ in case alone are one. */
function distinct(values: readonly string[]): string[] {
  const byWords = new Map<string, string>();
  for (const value of values) {
    const words = value.toLowerCase();
    if (!byWords.has(words)) byWords.set(words, value);
  }
  return [...byWords.values()];
}

/** A property that holds several values, such as labels, as the button that opens the list of them
 *  (SP5, IE). Each press puts one in or out, words no value has offer themselves as a new one, and
 *  the set is saved once, as the list closes. At `maxCount` it says so, and values only come out. */
function ValuesPicker({
  label,
  values,
  options,
  onSave,
  maxLength,
  maxCount = Number.POSITIVE_INFINITY,
  uncounted,
  error,
  disabled = false,
  open: heldOpen,
  onOpenChange,
  className,
  children,
}: {
  /** The property, such as "Labels". */
  label: string;
  values: readonly string[];
  /** The values to offer beside those it holds. */
  options: readonly string[];
  onSave: (values: string[]) => void;
  /** The longest new value, in characters. */
  maxLength?: number;
  /** The most values the property holds. */
  maxCount?: number;
  /** A value it may hold beside those. */
  uncounted?: string | undefined;
  /** Why the values to offer could not be listed. */
  error?: string | undefined;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** The values as the row draws them. */
  children: ReactNode;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = heldOpen ?? ownOpen;
  const [draft, setDraft] = useState<string[] | null>(null);
  const [typed, setTyped] = useState("");
  const chosen = draft ?? [...values];
  const known = distinct([...values, ...chosen, ...options]);
  const full = chosen.filter((value) => value !== uncounted).length >= maxCount;
  const fullNote = useId();
  const words = typed.trim();
  const isNew = words !== "" && !known.some((value) => sameWords(value, words));
  const changeOpen = (next: boolean) => {
    if (!next) {
      if (draft !== null && !sameSet(draft, values)) onSave(draft);
      setDraft(null);
      setTyped("");
    }
    setOwnOpen(next);
    onOpenChange?.(next);
  };
  return (
    <Combobox<string, true>
      autoHighlight
      inputValue={typed}
      items={isNew ? [...known, words] : known}
      multiple
      onInputValueChange={setTyped}
      onOpenChange={changeOpen}
      onValueChange={(next) => {
        setDraft(next);
        setTyped("");
      }}
      open={open}
      value={chosen}
    >
      <ComboboxTrigger
        className={cn(valueTriggerClass, className)}
        disabled={disabled}
        label={
          values.length === 0 ? `Add ${label.toLowerCase()}` : `${label}: ${values.join(", ")}`
        }
        render={<Button size="sm" variant="ghost" />}
      >
        {children}
      </ComboboxTrigger>
      <ComboboxContent align="start" className="w-56">
        <ComboboxInput
          aria-describedby={full ? fullNote : undefined}
          aria-label={`Filter or add ${label.toLowerCase()}`}
          maxLength={maxLength}
          placeholder={`${label}…`}
          showTrigger={false}
        />
        {full ? (
          <Text
            className="block px-3 py-1.5"
            id={fullNote}
            role="status"
            size="caption"
            tone="muted"
          >
            {maxCount} at most. Take one out first.
          </Text>
        ) : null}
        {error === undefined ? null : (
          <Text className="block px-3 py-1.5" role="alert" size="caption" tone="muted">
            {error}
          </Text>
        )}
        <ComboboxEmpty>Type to add one</ComboboxEmpty>
        <ComboboxList>
          {(value: string) => (
            <ComboboxItem disabled={full && !chosen.includes(value)} key={value} value={value}>
              <span className="truncate">
                {isNew && value === words ? `Create “${value}”` : value}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export { ValuesPicker };
