import { ChoiceMenu } from "@legion/ui/blocks/choice-menu";
import { SelectionBar } from "@legion/ui/blocks/selection-bar";
import { Button } from "@legion/ui/components/button";
import type { ReactNode } from "react";

import { CommandButton } from "@/commands/command-button";
import { type InboxMarks, SNOOZE_PRESETS } from "@/data/inbox/selection";

/** What the bar says in the count's place: the snooze in flight, Select all, or the count. */
function barLabel(marks: InboxMarks): string {
  if (marks.snoozing !== 0) return `Snoozing ${marks.snoozing}…`;
  if (marks.allRows) return "Every row selected";
  return `${marks.drawnMarks.size} selected`;
}

/**
 * The Inbox's selection bar, at the foot of the list column (R6): the count, a refused snooze's
 * reason, then Snooze for the marked asks, Dismiss for the marked threads, Select all and Clear.
 * It stays while its own snooze is out, so the refusal has somewhere to land (INB-106).
 */
export function InboxSelectionBar({ marks }: { marks: InboxMarks }): ReactNode {
  const { selectedAsks, selectedThreads, snoozing } = marks;
  return (
    <SelectionBar
      count={marks.drawnMarks.size}
      label={barLabel(marks)}
      message={marks.snoozeRefusal}
    >
      {/* The picker stays while its write is out; a second pick then does nothing (INB-100). */}
      {selectedAsks.length === 0 && snoozing === 0 ? null : (
        <ChoiceMenu
          choices={SNOOZE_PRESETS}
          label="Snooze…"
          name="Snooze selected asks"
          onPick={(id) => {
            const preset = SNOOZE_PRESETS.find((each) => each.id === id);
            if (snoozing === 0 && preset !== undefined) marks.snoozePick(preset.until(new Date()));
          }}
        />
      )}
      {selectedThreads.length === 0 ? null : (
        <Button
          aria-label="Dismiss selected threads"
          onClick={marks.dismissPick}
          size="sm"
          variant="ghost"
        >
          Dismiss
        </Button>
      )}
      {marks.allRows ? null : (
        <CommandButton commandId="record-list.select-all" size="sm" variant="ghost" />
      )}
      {/* Escape clears the marks too; a refusal that stands with no mark has only this button. */}
      {marks.drawnMarks.size > 0 ? (
        <CommandButton commandId="record-list.close-peek" size="sm" variant="ghost" />
      ) : (
        <Button onClick={marks.clearSelection} size="sm" variant="ghost">
          Clear selection
        </Button>
      )}
    </SelectionBar>
  );
}
