import { type ReactNode, useState } from "react";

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

/** A property that holds several values, such as labels, as the button that opens the list of them
 *  (SP5, IE). Each press puts one in or out, words no value has offer themselves as a new one, and
 *  the set is saved once, as the list closes. */
function ValuesPicker({
  label,
  values,
  options,
  onSave,
  maxLength,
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
  const known = [...new Set([...values, ...options, ...chosen])];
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
          aria-label={`Filter or add ${label.toLowerCase()}`}
          maxLength={maxLength}
          placeholder={`${label}…`}
          showTrigger={false}
        />
        <ComboboxEmpty>Type to add one</ComboboxEmpty>
        <ComboboxList>
          {(value: string) => (
            <ComboboxItem key={value} value={value}>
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
