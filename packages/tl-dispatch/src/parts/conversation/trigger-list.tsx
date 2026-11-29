import { ListRow } from "@legion/ui/blocks/list-row";
import { Button } from "@legion/ui/components/button";
import { Text } from "@legion/ui/components/text";
import { panelMotion } from "@legion/ui/lib/overlay-styles";
import { type ReactNode, useEffect, useRef } from "react";

/** One row of the list: what it writes as it reads, a muted mark beside it, what it does, the
 *  heading of its kind, and a control of its own, such as the one that lists a row's parts. */
export interface TriggerRow {
  readonly id: string;
  readonly label: string;
  readonly mark?: string;
  readonly description?: string;
  readonly group?: string;
  readonly action?: { readonly label: string; readonly onPress: () => void };
}

/** A line under the rows: what the list is while it holds none, or what more typing adds. */
export interface TriggerNote {
  readonly text: string;
  readonly danger: boolean;
}

/** The id of the list's row at `index`, for the box's `aria-activedescendant`. */
export function triggerRowId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

/** The rows in runs of one heading, each row with its index in the whole list. */
function sections(rows: readonly TriggerRow[]) {
  const runs: { group: string | undefined; rows: { row: TriggerRow; index: number }[] }[] = [];
  rows.forEach((row, index) => {
    const last = runs.at(-1);
    if (last !== undefined && last.group === row.group) last.rows.push({ row, index });
    else runs.push({ group: row.group, rows: [{ row, index }] });
  });
  return runs;
}

/**
 * The list a trigger typed in the composer opens above the box: the session's slash commands, or
 * the records a reference can name, under their kinds' headings. The box keeps the focus and the
 * keys (its arrows move `active`, Enter or Tab picks it), so this list takes the pointer alone: a
 * click picks a row without taking the caret out of the box. Each row is a list row (LR3), so its
 * highlight is the app's one row fill, and a long description is cut to the row as every row's
 * is. `notes` are the lines under the rows.
 */
export function TriggerList({
  id,
  label,
  rows,
  notes = [],
  active,
  onPick,
  onHighlight,
}: {
  id: string;
  label: string;
  rows: readonly TriggerRow[];
  notes?: readonly TriggerNote[];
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
  const option = ({ row, index }: { row: TriggerRow; index: number }) => (
    <ListRow
      aria-selected={index === active}
      description={row.description}
      end={
        <>
          {row.mark === undefined ? null : (
            <Text size="caption" tone="muted">
              {row.mark}
            </Text>
          )}
          {row.action === undefined ? null : (
            <Button
              onClick={(event) => {
                // Lists the row's parts; it is no pick of the row.
                event.stopPropagation();
                row.action?.onPress();
              }}
              size="xs"
              variant="ghost"
            >
              {row.action.label}
            </Button>
          )}
        </>
      }
      highlighted={index === active}
      id={triggerRowId(id, index)}
      key={row.id}
      onClick={() => onPick(index)}
      // Keeps the caret in the box, so the person types on after picking.
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={() => {
        if (index !== active) onHighlight(index);
      }}
      role="option"
      // The box keeps the focus and names this row as its active descendant.
      tabIndex={-1}
      title={row.label}
    />
  );
  return (
    <div
      className={`absolute inset-x-0 bottom-full z-10 mb-2 flex max-h-72 flex-col overflow-y-auto rounded-lg border bg-popover py-1 text-popover-foreground shadow-popover ${panelMotion}`}
      ref={list}
    >
      <div aria-label={label} className="flex flex-col" id={id} role="listbox">
        {sections(rows).map((section) =>
          section.group === undefined ? (
            section.rows.map(option)
          ) : (
            // biome-ignore lint/a11y/useSemanticElements: a listbox owns only its options and groups of options; a fieldset is neither.
            <div
              aria-labelledby={`${id}-${section.rows[0]?.index}-group`}
              className="flex flex-col"
              key={`group-${section.rows[0]?.index}`}
              role="group"
            >
              <Text
                className="px-gutter pt-2 pb-1"
                id={`${id}-${section.rows[0]?.index}-group`}
                size="caption"
                tone="muted"
                weight="medium"
              >
                {section.group}
              </Text>
              {section.rows.map(option)}
            </div>
          )
        )}
      </div>
      {notes.map((note) => (
        <Text
          className={note.danger ? "px-gutter py-2 text-danger" : "px-gutter py-2"}
          key={note.text}
          size="caption"
          tone={note.danger ? "default" : "muted"}
        >
          {note.text}
        </Text>
      ))}
    </div>
  );
}
