import { Button } from "@legion/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { Input } from "@legion/ui/components/input";
import { Label } from "@legion/ui/components/label";
import { Text } from "@legion/ui/components/text";
import { CalendarDays, ChevronDownIcon } from "lucide-react";
import { type FormEvent, type ReactNode, useId, useState } from "react";

import {
  customRange,
  deliveryWindow,
  PRESET_LABELS,
  utcDate,
  WINDOW_PRESETS,
  type WindowChoice,
  windowLastDay,
} from "@/data/delivery";
import { useAddress } from "@/navigation/hooks";
import { useDeliveryAddress } from "./filters";

const CUSTOM = "custom";

const DATE_TEXT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const dateText = (date: string) => DATE_TEXT.format(new Date(`${date}T00:00:00Z`));

/** A window as its control names it: "Last 28 days", "Nov 1 – Nov 7", or "Nov 1" for one day. */
function windowText(choice: WindowChoice): string {
  if (choice.kind === "preset") return PRESET_LABELS[choice.preset];
  const first = utcDate(choice.from);
  const last = windowLastDay(choice.to);
  return first === last ? dateText(first) : `${dateText(first)} – ${dateText(last)}`;
}

const ANSWERED = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** The days Dispatch resolved the window to, and when it answered, as upstream's header named
 *  them: a preset says which days it holds. No answer time is said before the first answer. */
export function WindowDays({
  window,
  answeredAt,
}: {
  window: { from: string; to: string };
  answeredAt: number;
}): ReactNode {
  const days = windowText({ kind: "custom", from: window.from, to: window.to });
  return (
    <Text className="px-gutter pt-3" data-slot="delivery-window-days" size="caption" tone="muted">
      {answeredAt > 0 ? `${days} · Answered ${ANSWERED.format(answeredAt)}` : days}
    </Text>
  );
}

/** Writes a window into the address, as upstream does: in place, so Back leaves the page, and
 *  the filters stay. */
export function useSetWindow(): (choice: WindowChoice) => void {
  return useDeliveryAddress().setWindow;
}

/**
 * The Delivery page's window, in its header: a menu of the rolling presets (the last 7, 14, 28
 * or 84 days, whose end stays at the present) and a custom range, which `onCustom` opens. A
 * preset writes the address's `window`, as upstream's control does.
 */
function DeliveryWindow({
  value,
  onCustom,
}: {
  value: WindowChoice;
  onCustom: () => void;
}): ReactNode {
  const setWindow = useSetWindow();
  const text = windowText(value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button aria-label={`Window: ${text}`} size="sm" variant="outline" />}
      >
        <CalendarDays aria-hidden data-icon="inline-start" />
        {text}
        <ChevronDownIcon aria-hidden data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          onValueChange={(picked) => {
            if (picked === CUSTOM) {
              onCustom();
              return;
            }
            const preset = WINDOW_PRESETS.find((candidate) => candidate === picked);
            if (preset !== undefined) setWindow({ kind: "preset", preset });
          }}
          value={value.kind === "preset" ? value.preset : CUSTOM}
        >
          {WINDOW_PRESETS.map((preset) => (
            <DropdownMenuRadioItem key={preset} value={preset}>
              {PRESET_LABELS[preset]}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value={CUSTOM}>Custom range…</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The window's two parts for the page to place: the header's menu, and the custom range's row
 *  under the header while it is open (else null). Both read the window from the address. */
export function useWindowControl(): { control: ReactNode; range: ReactNode } {
  const value = deliveryWindow(useAddress().search);
  const [custom, setCustom] = useState(false);
  return {
    control: <DeliveryWindow onCustom={() => setCustom(true)} value={value} />,
    range: custom ? <CustomRange onClose={() => setCustom(false)} value={value} /> : null,
  };
}

/** A range of whole UTC days, from two dates, as a row under the header. It is applied only once
 *  both dates are set and it spans at most 84 days, the server's limit; else it is refused here
 *  with the reason, and nothing is written. Applied, it writes `from` and `to`, and closes. */
function CustomRange({ value, onClose }: { value: WindowChoice; onClose: () => void }): ReactNode {
  const id = useId();
  const setWindow = useSetWindow();
  const [from, setFrom] = useState(value.kind === "custom" ? utcDate(value.from) : "");
  const [to, setTo] = useState(value.kind === "custom" ? windowLastDay(value.to) : "");
  const [refused, setRefused] = useState<string | null>(null);
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const range = customRange(from, to);
    if ("refused" in range) {
      setRefused(range.refused);
      return;
    }
    setRefused(null);
    setWindow({ kind: "custom", ...range });
    onClose();
  };
  return (
    <form
      aria-label="Custom range"
      className="flex flex-wrap items-end gap-3 border-b px-gutter py-3"
      onSubmit={apply}
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-from`}>From</Label>
        <Input
          id={`${id}-from`}
          onChange={(event) => setFrom(event.target.value)}
          type="date"
          value={from}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${id}-to`}>To</Label>
        <Input
          id={`${id}-to`}
          onChange={(event) => setTo(event.target.value)}
          type="date"
          value={to}
        />
      </div>
      <Text className="pb-2" size="caption" tone="muted">
        Whole days, in UTC
      </Text>
      <div className="flex gap-2">
        <Button size="sm" type="submit" variant="outline">
          Apply
        </Button>
        <Button onClick={onClose} size="sm" variant="ghost">
          Cancel
        </Button>
      </div>
      {refused === null ? null : (
        <Text className="basis-full text-danger" render={<p />} role="alert" size="caption">
          {refused}
        </Text>
      )}
    </form>
  );
}
