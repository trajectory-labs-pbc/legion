import { ListRow } from "@legion/ui/blocks/list-row";
import { Text } from "@legion/ui/components/text";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { type ReactNode, useEffect, useRef } from "react";

/** One row of the list: what it writes as it reads, a muted mark beside it, and what it does. */
export interface TriggerRow {
  readonly id: string;
  readonly label: string;
  readonly mark?: string;
  readonly description?: string;
}

/** The id of the list's row at `index`, for the box's `aria-activedescendant`. */
export function triggerRowId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

/**
 * The list a trigger typed in the composer opens above the box: the session's slash commands, or
 * the records a reference can name. The box keeps the focus and the keys (its arrows move
 * `active`, Enter or Tab picks it), so this list takes the pointer alone: a press picks a row
 * without taking the caret out of the box. Each row is a list row (LR3), so its highlight is the
 * app's one row fill, and a long description is cut to the row as every row's is.
 */
export function TriggerList({
  id,
  label,
  rows,
  active,
  onPick,
  onHighlight,
}: {
  id: string;
  label: string;
  rows: readonly TriggerRow[];
  active: number;
  onPick: (index: number) => void;
  onHighlight: (index: number) => void;
}): ReactNode {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current
      ?.querySelector(`#${CSS.escape(triggerRowId(id, active))}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, id]);
  return (
    <div
      aria-label={label}
      className={`absolute inset-x-0 bottom-full z-10 mb-2 flex max-h-72 flex-col overflow-y-auto rounded-lg border bg-popover py-1 text-popover-foreground shadow-popover ${panelMotion}`}
      id={id}
      ref={list}
      role="listbox"
    >
      {rows.map((row, index) => (
        <ListRow
          aria-selected={index === active}
          description={row.description}
          end={
            row.mark === undefined ? undefined : (
              <Text size="caption" tone="muted">
                {row.mark}
              </Text>
            )
          }
          highlighted={index === active}
          id={triggerRowId(id, index)}
          key={row.id}
          // Keeps the caret in the box, so the person types on after picking.
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(index);
          }}
          onMouseMove={() => {
            if (index !== active) onHighlight(index);
          }}
          role="option"
          // The box keeps the focus and names this row as its active descendant.
          tabIndex={-1}
          title={row.label}
        />
      ))}
    </div>
  );
}
