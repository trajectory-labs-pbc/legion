import { cn } from "cn";
import { type ReactNode, useEffect, useRef } from "react";
import { listItemClass } from "#registry/legion/lib/overlay-parts";
import { textVariants } from "#registry/legion/lib/typography";
import { Button } from "#registry/legion/ui/button";

/** One row of the list: what it writes as it reads, a muted mark beside it, what it does, the
 *  heading of its kind, and a control of its own, such as the one that lists a row's parts, with
 *  the key that does the same. */
export interface TriggerRow {
  readonly id: string;
  readonly label: string;
  readonly mark?: string;
  readonly description?: string;
  readonly group?: string;
  readonly action?: {
    readonly label: string;
    /** The key that does what the control does, said to a screen reader in the row's name. */
    readonly key: string;
    readonly onPress: () => void;
  };
}

/** A line under the rows: what the list is while it holds none, or what more typing adds. */
export interface TriggerNote {
  readonly text: string;
  readonly danger: boolean;
}

/** The id of the list's row at `index`, for the field's `aria-activedescendant`. */
export function triggerRowId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

/** The menu's fade in. It leaves at once, with the trigger typed out of the field. */
const listMotion =
  "motion-safe:transition-opacity motion-safe:duration-(--duration-popup) motion-safe:starting:opacity-0";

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
 * The list a trigger typed in a text field opens above it, at a menu's density: each row one line
 * of its name and its description, muted and cut, under its kind's heading. The field keeps the
 * focus and the keys (its arrows move `active`, Enter or Tab picks it), so the list takes the
 * pointer alone: a click picks a row without taking the caret out of the field. A row's control
 * takes no focus; the key named in the row does what it does. `notes` are the lines under the
 * rows, which a screen reader hears as they change.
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
    // biome-ignore lint/a11y/useKeyWithClickEvents: the field keeps the focus and takes the keys for its active descendant.
    <div
      aria-selected={index === active}
      className={cn(listItemClass, "pr-2")}
      data-highlighted={index === active ? "" : undefined}
      data-slot="trigger-list-item"
      id={triggerRowId(id, index)}
      key={row.id}
      onClick={() => onPick(index)}
      // Keeps the caret in the field, so the person types on after picking.
      onMouseDown={(event) => event.preventDefault()}
      onMouseMove={() => {
        if (index !== active) onHighlight(index);
      }}
      role="option"
      // The field keeps the focus and names this row as its active descendant.
      tabIndex={-1}
    >
      <span className="max-w-2/3 shrink-0 truncate">{row.label}</span>
      {row.description === undefined ? null : (
        <span className={cn("min-w-0 flex-1 truncate", textVariants({ tone: "muted" }))}>
          {row.description}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {row.mark === undefined ? null : (
          <span className={textVariants({ size: "caption", tone: "muted" })}>{row.mark}</span>
        )}
        {row.action === undefined ? null : (
          <>
            <span className="sr-only">{`${row.action.key}: ${row.action.label}`}</span>
            <Button
              aria-hidden
              onClick={(event) => {
                // Lists the row's parts; it is no pick of the row.
                event.stopPropagation();
                row.action?.onPress();
              }}
              size="xs"
              tabIndex={-1}
              variant="ghost"
            >
              {row.action.label}
            </Button>
          </>
        )}
      </span>
    </div>
  );
  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-full z-10 mb-2 flex max-h-72 flex-col overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-popover",
        listMotion
      )}
      data-slot="trigger-list"
      ref={list}
    >
      <div aria-label={label} className="flex flex-col" id={id} role="listbox">
        {sections(rows).map((section) => {
          const first = section.rows[0]?.index;
          return section.group === undefined ? (
            section.rows.map(option)
          ) : (
            // biome-ignore lint/a11y/useSemanticElements: a listbox owns only its options and groups of options; a fieldset is neither.
            <div
              aria-labelledby={`${id}-${first}-group`}
              className="flex flex-col"
              key={`group-${first}`}
              role="group"
            >
              <div
                className={cn("px-2 py-1.5", textVariants({ size: "caption", tone: "muted" }))}
                id={`${id}-${first}-group`}
              >
                {section.group}
              </div>
              {section.rows.map(option)}
            </div>
          );
        })}
      </div>
      <div role="status">
        {notes.map((note) => (
          <p
            className={cn(
              "px-2 py-1.5",
              textVariants({ size: "caption", tone: note.danger ? "danger" : "muted" })
            )}
            key={note.text}
          >
            {note.text}
          </p>
        ))}
      </div>
    </div>
  );
}
