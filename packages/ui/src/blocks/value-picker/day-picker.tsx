import { type ReactNode, useRef, useState } from "react";

import { cn } from "#registry/legion/lib/utils";
import { Button } from "#registry/legion/ui/button";
import { Input } from "#registry/legion/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "#registry/legion/ui/popover";
import { valueTriggerClass } from "./value-trigger";

/** A property that is a day of the calendar, as the button that opens its date field (SP5, IE). A
 *  date field reports a whole day at each digit of a typed year, so what is typed is saved once, by
 *  Set, Enter or as the popover closes. Escape saves nothing. */
function DayPicker({
  label,
  value,
  onPick,
  disabled = false,
  open: heldOpen,
  onOpenChange,
  className,
  children,
}: {
  /** The property, such as "Due date". */
  label: string;
  /** The day as `YYYY-MM-DD`; null for none. */
  value: string | null;
  onPick: (day: string | null) => void;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  /** The day as the row draws it. */
  children: ReactNode;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const close = (picked: string | null) => {
    if (picked !== value) onPick(picked);
    setDraft(null);
    setOwnOpen(false);
    onOpenChange?.(false);
  };
  /** The day typed; the day it had where only a part of one is typed. */
  const typedDay = () => {
    if (draft === null || field.current?.validity.badInput === true) return value;
    return draft === "" ? null : draft;
  };
  return (
    <Popover
      onOpenChange={(next, details) => {
        if (!next) {
          close(details.reason === "escape-key" ? value : typedDay());
          return;
        }
        setOwnOpen(true);
        onOpenChange?.(true);
      }}
      open={heldOpen ?? ownOpen}
    >
      <PopoverTrigger
        aria-label={value === null ? `Add ${label.toLowerCase()}` : `${label}: ${value}`}
        className={cn(valueTriggerClass, className)}
        disabled={disabled}
        render={<Button size="sm" variant="ghost" />}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-2">
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            close(typedDay());
          }}
        >
          <Input
            aria-label={label}
            onChange={(event) => setDraft(event.target.value)}
            ref={field}
            type="date"
            value={draft ?? value ?? ""}
          />
          {/* Chromium sends a form from a date field on Enter only when it has a submit button. */}
          <Button size="sm" type="submit">
            Set
          </Button>
          {value === null ? null : (
            <Button onClick={() => close(null)} size="sm" type="button" variant="ghost">
              Clear
            </Button>
          )}
        </form>
      </PopoverContent>
    </Popover>
  );
}

export { DayPicker };
