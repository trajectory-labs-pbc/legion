import type { ReactNode } from "react";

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

/** What a picker chooses between: a value two options can be told apart by. */
type PickedValue = string | number | null;

/** One value a picker offers. */
interface ValuePickerOption<Value extends PickedValue> {
  value: Value;
  /** What the option reads, which typing filters by. */
  label: string;
  glyph?: ReactNode;
}

/** A property's value that opens the list of the values it can take (SP5, IE): the value is the
 *  button, typing filters the list, and the current value is checked. A pick closes it. With
 *  `disabled` the value shows as it is and opens nothing. */
function ValuePicker<Value extends PickedValue>({
  label,
  value,
  valueText,
  inherited = false,
  options,
  onPick,
  disabled = false,
  open,
  onOpenChange,
  className,
  children,
}: {
  /** The property, such as "Status": the button is named by it and its value. */
  label: string;
  value: Value;
  /** The value in words, where the row says more than its option, such as whose it is. */
  valueText?: string;
  /** The value comes from another record, not this one: no option is checked, and a pick of the same
   *  value makes it this one's own. */
  inherited?: boolean;
  options: readonly ValuePickerOption<Value>[];
  onPick: (value: Value) => void;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** The value as the row draws it, its glyph and its words. */
  children: ReactNode;
}) {
  const current = options.find((option) => option.value === value) ?? null;
  return (
    <Combobox<ValuePickerOption<Value>>
      autoHighlight
      items={options}
      onValueChange={(picked) => {
        if (picked !== null && (inherited || picked.value !== value)) onPick(picked.value);
      }}
      value={inherited ? null : current}
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange === undefined ? {} : { onOpenChange: (next) => onOpenChange(next) })}
    >
      <ComboboxTrigger
        className={cn(valueTriggerClass, className)}
        disabled={disabled}
        label={`${label}: ${valueText ?? current?.label ?? value}`}
        render={<Button size="sm" variant="ghost" />}
      >
        {children}
      </ComboboxTrigger>
      <ComboboxContent align="start" className="w-56">
        <ComboboxInput
          aria-label={`Filter ${label.toLowerCase()}`}
          placeholder={`${label}…`}
          showTrigger={false}
        />
        <ComboboxEmpty>No match</ComboboxEmpty>
        <ComboboxList>
          {(option: ValuePickerOption<Value>) => (
            <ComboboxItem key={JSON.stringify(option.value)} value={option}>
              {option.glyph}
              <span className="truncate">{option.label}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export { ValuePicker, type ValuePickerOption };
