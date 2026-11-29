import { Button } from "@legion/ui/components/button";
import { Count } from "@legion/ui/components/count";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@legion/ui/components/dropdown-menu";
import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { BotIcon, Settings2Icon } from "lucide-react";
import type { ReactNode } from "react";

import {
  type AgentOption,
  COLOR_BY_OPTIONS,
  type DeliveryDisplay,
  type MergeColour,
} from "@/data/delivery-display";
import { FilterValues } from "@/parts/filter-menu";
import { KeyTone } from "./measures";

/** The series' colours, in the order values take them. */
const SERIES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const;

/** How many values have a colour of their own; the next share Other. */
export const MERGE_COLOURS = SERIES.length;

/** A value's colour as a swatch's class. */
export function swatchOf(colour: MergeColour): string {
  if (colour.kind === "placeholder") return "bg-faint-foreground";
  if (colour.kind === "other") return "bg-muted-foreground";
  return SERIES[colour.slot] ?? "bg-muted-foreground";
}

/** A merge's dot, in its value's colour. */
export function MergeDot({ colour }: { colour: MergeColour }): ReactNode {
  return <span aria-hidden className={cn("size-2 shrink-0 rounded-full", swatchOf(colour))} />;
}

/** The key of the merges' colours: each value shown with its colour, in the colours' order, then
 *  Other, then the placeholders. */
export function MergeKey({
  entries,
}: {
  entries: readonly { key: string; label: string; colour: MergeColour }[];
}): ReactNode {
  if (entries.length === 0) return null;
  const rank = (colour: MergeColour) =>
    colour.kind === "series"
      ? colour.slot
      : colour.kind === "other"
        ? MERGE_COLOURS
        : MERGE_COLOURS + 1;
  const sorted = [...entries].sort((a, b) => rank(a.colour) - rank(b.colour));
  // The values that share Other are named once, as Other.
  const shown = sorted.filter(
    (entry, at) =>
      entry.colour.kind !== "other" || sorted.findIndex((one) => one.colour.kind === "other") === at
  );
  return (
    <Text
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
      data-slot="delivery-merge-key"
      render={<p />}
      size="caption"
      tone="muted"
    >
      {shown.map((entry) => (
        <KeyTone key={entry.key} round swatch={swatchOf(entry.colour)}>
          {entry.colour.kind === "other" ? "Other" : entry.label}
        </KeyTone>
      ))}
    </Text>
  );
}

/**
 * The header's Display menu, as upstream's controls over the chart: the timeline or the list, the
 * facet the merges are coloured by, whether the timeline gives each value its own lane, and,
 * coloured by Parent agent, the values that have their own colour and lane. Each writes the
 * address.
 */
export function DisplayMenu({
  display,
  agents,
  onChange,
}: {
  display: DeliveryDisplay;
  agents: readonly AgentOption[];
  onChange: (display: DeliveryDisplay) => void;
}): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button data-hit-area size="sm" variant="ghost" />}>
        <Settings2Icon aria-hidden data-icon="inline-start" />
        Display
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>View</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(picked) =>
              onChange({ ...display, mode: picked === "list" ? "list" : "timeline" })
            }
            value={display.mode}
          >
            <DropdownMenuRadioItem closeOnClick={false} value="timeline">
              Timeline
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem closeOnClick={false} value="list">
              List
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Colour merges by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(picked) => {
              const colorBy = COLOR_BY_OPTIONS.find((option) => option.value === picked)?.value;
              if (colorBy !== undefined) onChange({ ...display, colorBy });
            }}
            value={display.colorBy}
          >
            {COLOR_BY_OPTIONS.map((option) => (
              <DropdownMenuRadioItem closeOnClick={false} key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {display.colorBy === "parentAgent" ? (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <BotIcon aria-hidden />
              <span className="min-w-0 flex-1">Own colour and lane</span>
              <Count aria-hidden value={display.agents.length} />
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="min-w-56">
              <FilterValues
                field={{
                  id: "agents",
                  name: "Parent agent",
                  icon: BotIcon,
                  options: agents,
                  picked: display.agents,
                }}
                onPick={(picked) => onChange({ ...display, agents: [...picked] })}
              />
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ) : null}
        {display.mode === "timeline" ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={display.lanes}
              onCheckedChange={(lanes) => onChange({ ...display, lanes })}
            >
              Swimlanes
            </DropdownMenuCheckboxItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
