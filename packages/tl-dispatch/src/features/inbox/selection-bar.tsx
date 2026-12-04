import { SelectionBar } from "@legion/ui/blocks/selection-bar";
import { Button } from "@legion/ui/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@legion/ui/ui/dropdown-menu";
import type { ReactNode, RefObject } from "react";

import { CommandButton } from "@/commands/command-button";
import { HotkeyTooltip } from "@/commands/hotkey-tooltip";
import { ClearSelectionIcon, SnoozeIcon } from "@/commands/icons";
import { BULK_SNOOZE_CHOICES, type InboxBulk } from "@/data/inbox/bulk";

/** In a narrow list column, such as beside the pane or on a phone, the buttons show their icons
 *  only, and their tooltips name them. */
const LABEL = "@max-2xl:sr-only";

/**
 * The bar at the bottom of the list column while rows are selected (R6): the count, the bulk
 * snooze's refusal or progress, then Snooze, Mark read, Dismiss, Select all and Clear. Each
 * button but Clear is the command its key runs, so its key, its label and its gate are the keys'.
 * Clear clears at once, whatever has the focus. Snooze opens a menu of upstream's presets
 * (INB-100); it stays while the bar shows, with its presets off while no selected ask is left or
 * a snooze is out, so the focus is not dropped under the reader's hand.
 */
export function InboxSelectionBar({
  bulk,
  pickerRef,
  onPickerFocus,
  onPickerPress,
}: {
  bulk: InboxBulk;
  pickerRef: RefObject<HTMLButtonElement | null>;
  /** Where the focus came from as the picker took it, so Escape knows the row one level out. */
  onPickerFocus: (from: Element | null) => void;
  /** A pointer pressed the picker, so no row is the one Escape goes back to. */
  onPickerPress: () => void;
}): ReactNode {
  if (!bulk.barShown) return null;
  return (
    <SelectionBar count={bulk.count} message={bulk.message}>
      <DropdownMenu>
        <HotkeyTooltip commandId="inbox-row.snooze">
          <DropdownMenuTrigger
            data-inbox-bulk-snooze=""
            onFocus={(event) => onPickerFocus(event.relatedTarget)}
            onPointerDown={onPickerPress}
            ref={pickerRef}
            render={<Button size="sm" variant="ghost" />}
          >
            <SnoozeIcon aria-hidden data-icon="inline-start" />
            <span className={LABEL}>Snooze</span>
          </DropdownMenuTrigger>
        </HotkeyTooltip>
        <DropdownMenuContent align="end" side="top">
          {BULK_SNOOZE_CHOICES.map((choice) => (
            <DropdownMenuItem
              disabled={bulk.snoozing || bulk.asks === 0}
              key={choice.id}
              onClick={() => bulk.snooze(choice.id)}
            >
              {choice.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <CommandButton
        commandId="inbox-row.mark-read"
        labelClassName={LABEL}
        showIfDisabled
        size="sm"
        variant="ghost"
      />
      <CommandButton
        commandId="inbox-row.dismiss"
        labelClassName={LABEL}
        showIfDisabled
        size="sm"
        variant="ghost"
      />
      <CommandButton
        commandId="inbox-row.select-all"
        labelClassName={LABEL}
        size="sm"
        variant="ghost"
      />
      <HotkeyTooltip commandId="inbox.back-to-row" label="Clear selection">
        <Button onClick={bulk.clear} size="sm" variant="ghost">
          <ClearSelectionIcon aria-hidden data-icon="inline-start" />
          <span className={LABEL}>Clear selection</span>
        </Button>
      </HotkeyTooltip>
    </SelectionBar>
  );
}
