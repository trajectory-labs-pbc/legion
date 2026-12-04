import { ListView, type ListViewGroup } from "@legion/ui/blocks/list-view";
import { Button } from "@legion/ui/ui/button";
import { type FocusEvent, type ReactNode, type RefObject, useRef, useState } from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { isEditableTarget, roveFocus } from "@/upstream/shell";

/** A group of a `List`: its header and rows, and its Show more while rows wait behind it. */
export interface ListGroup extends Omit<ListViewGroup, "end"> {
  /** The rows the group's Show more draws; 0 while none wait, and then it has no Show more. */
  more: number;
  /** The group's name in its Show more's text; undefined leaves the name out. */
  name: string | undefined;
}

/** With a reading pane, the keys move the row the pane shows, and the focus stays put. The
 *  pane shows beside the list, or in its place, where Escape from the pane or from the page's
 *  body (where a control that went away leaves the focus) runs `close`, and `j` and `k` move the
 *  pane's row with the focus left where it is. */
export type ListPane = ListPaneKeys &
  ({ kind: "beside" } | { kind: "in-place"; close: () => void });

/** The keys the list gives a pane: its moves and how its parts are found. */
export interface ListPaneKeys {
  /** Selects the row `delta` rows from the selected one. */
  step: (delta: 1 | -1) => void;
  /** Whether a row is `delta` rows from the selected one. */
  canStep: (delta: 1 | -1) => boolean;
  /** The focusable part of the row the pane shows; null while the list draws none. */
  selectedRow: () => HTMLElement | null;
  /** The pane, from which `j`, `k` and Escape first bring the focus back to the selected row. */
  region: RefObject<HTMLElement | null>;
  /** The link `o` follows, the page of the row the pane shows; null while it draws none. */
  openLink: () => HTMLElement | null;
  /** The pane's scroller, which `l` gives the focus; null while the pane draws no row. */
  scroller: () => HTMLElement | null;
}

/** What Escape does past the list's own steps back, such as clearing a selection: while it
 *  applies, and what it does. It never runs from a text box, whose Escape is the box's own. */
export interface ListLevelOut {
  when: () => boolean;
  run: () => void;
}

/** A row of `list-row`, and the part of it that takes the focus and the click. */
const ROW = '[data-slot="list-row"]';
export const ROW_FOCUS = '[data-slot="list-row-content"]';

/** Where the focus is, for the keys' gates: on a row, inside one, elsewhere in the list, in the
 *  pane, or outside both. */
type FocusPlace = "row" | "in-row" | "list" | "pane" | "outside";

function placeOf(list: HTMLElement | null, pane: HTMLElement | null): FocusPlace {
  const focused = document.activeElement;
  if (pane?.contains(focused) === true) return "pane";
  if (focused === null || list?.contains(focused) !== true) return "outside";
  if (focused.matches(ROW_FOCUS)) return "row";
  return focused.closest(ROW) === null ? "list" : "in-row";
}

interface ListActions {
  /** The group in hand, which holds the focus, while rows wait behind its Show more. */
  moreGroup: string | undefined;
  onShowMore: (key: string) => void;
  hasRows: boolean;
  /** Where the focus is now, read at the press. */
  place: () => FocusPlace;
  pane: ListPane | undefined;
  /** The focusable part of the row the pane shows; null while no drawn row is selected. */
  selectedRow: () => HTMLElement | null;
  /** Moves the row in hand one step: the pane's row, else the focus. */
  move: (delta: 1 | -1) => void;
  back: () => void;
  levelOut: ListLevelOut | undefined;
}

/** The list's commands at upstream's meanings, by name. */
function listActions({
  moreGroup,
  onShowMore,
  hasRows,
  place,
  pane,
  selectedRow,
  move,
  back,
  levelOut,
}: ListActions) {
  // Beside the pane the arrows move while the focus is anywhere in the list; without it, while
  // a row has the focus, so a control inside the row keeps its arrows.
  const arrows = () => {
    const at = place();
    return pane === undefined ? at === "row" : at !== "pane" && at !== "outside";
  };
  // From the pane, only while a drawn row is selected to come back to; in the list's place,
  // from the pane or the page's body.
  const backFrom = () => {
    const at = place();
    if (pane?.kind === "in-place") return at === "pane" || document.activeElement === document.body;
    return at === "pane" ? selectedRow() !== null : at === "row" || at === "in-row";
  };
  // In the list's place the steps are off at the list's ends, so the bar's buttons grey out.
  const canStep = (delta: 1 | -1) => pane?.kind !== "in-place" || pane.canStep(delta);
  return {
    "show-more": {
      enabled: moreGroup !== undefined,
      run: () => {
        if (moreGroup !== undefined) onShowMore(moreGroup);
      },
    },
    "next-row": { enabled: hasRows && canStep(1), run: () => move(1) },
    "previous-row": { enabled: hasRows && canStep(-1), run: () => move(-1) },
    "next-row-arrow": { enabled: hasRows, when: arrows, run: () => move(1) },
    "previous-row-arrow": { enabled: hasRows, when: arrows, run: () => move(-1) },
    // Only beside the pane until a row draws its own page's link.
    "open-row": {
      enabled: pane !== undefined,
      when: () => (pane?.openLink() ?? null) !== null,
      run: () => pane?.openLink()?.click(),
    },
    "read-pane": {
      enabled: pane !== undefined,
      when: () => (pane?.scroller() ?? null) !== null,
      run: () => pane?.scroller()?.focus(),
    },
    // The list's steps back first, then the page's level out, never from a text box.
    "back-to-row": {
      enabled: hasRows || levelOut !== undefined,
      when: () =>
        backFrom() || (!isEditableTarget(document.activeElement) && (levelOut?.when() ?? false)),
      run: () => {
        if (backFrom()) back();
        else levelOut?.run();
      },
    },
  };
}

/** The catalog contexts that hold the list's commands, by the page whose scope each is in. */
const LIST_CONTEXTS = { inbox: defineActions(appCatalog, "inbox", listActions) };

/** The context a `List` registers its commands in. */
export type ListContext = keyof typeof LIST_CONTEXTS;

/** The group of the list item that holds `element`. */
const groupOf = (element: EventTarget | null) =>
  element instanceof HTMLElement
    ? element.closest<HTMLElement>("[data-list-group]")?.dataset.listGroup
    : undefined;

/** The focusable part of the row that holds `element`. */
const rowFocusOf = (element: Element | null) =>
  element?.closest(ROW)?.querySelector<HTMLElement>(ROW_FOCUS) ?? null;

/** A group's Show more, which draws `more` rows. */
function ShowMore({
  more,
  name,
  onClick,
}: {
  more: number;
  name: string | undefined;
  onClick: () => void;
}): ReactNode {
  return (
    <Button
      className="w-full justify-start rounded-none px-3 text-muted-foreground"
      onClick={onClick}
      size="lg"
      variant="ghost"
    >
      Show {more} more
      {name === undefined ? "" : ` in ${name}`}
    </Button>
  );
}

/** The list view's groups: each group with rows waiting ends in its Show more. */
const viewGroups = (groups: readonly ListGroup[], onShowMore: (key: string) => void) =>
  groups.map(
    ({ more, name, ...group }): ListViewGroup => ({
      ...group,
      end:
        more === 0 ? undefined : (
          <ShowMore more={more} name={name} onClick={() => onShowMore(group.key)} />
        ),
    })
  );

/**
 * A page's list over `list-view`, with the list's commands, at upstream's meanings. `j` and `k`
 * move to the next and previous row, and so do the arrows while the focus is in the list. Beside
 * a reading pane they move the pane's row and the focus stays where it is, else they move the
 * focus. `o` opens the pane's row's page, with a pane only for now, and `l` moves the focus into
 * the pane's scroller, where the browser's own keys scroll it. Escape brings the focus back
 * to the row from inside it or from the pane, or brings the list back where the pane is in its
 * place, then leaves the row, then does the page's `levelOut`. `Shift+→` draws more rows of the group in hand, the one
 * that holds the focus. A command is off while it has nothing to act on, so its key stays the
 * browser's.
 */
export function List({
  context,
  label,
  groups,
  onShowMore,
  pane,
  levelOut,
}: {
  context: ListContext;
  label: string;
  groups: readonly ListGroup[];
  onShowMore: (key: string) => void;
  pane?: ListPane;
  /** What Escape does once the list has no step back left. */
  levelOut?: ListLevelOut;
}): ReactNode {
  const listRef = useRef<HTMLUListElement>(null);
  const [inHand, setInHand] = useState<string | undefined>(undefined);
  const place = () => placeOf(listRef.current, pane?.region.current ?? null);
  const leave = (event: FocusEvent<HTMLUListElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setInHand(undefined);
  };
  const moreGroup = groups.find((group) => group.key === inHand && group.more > 0)?.key;
  const rows = () => [...(listRef.current?.querySelectorAll<HTMLElement>(ROW_FOCUS) ?? [])];
  const selectedRow = () => pane?.selectedRow() ?? null;
  /** From the pane, brings the focus back to the selected row; says whether it did. */
  const leavePane = () => {
    if (place() !== "pane") return false;
    selectedRow()?.focus();
    return true;
  };
  const move = (delta: 1 | -1) => {
    if (pane === undefined) {
      roveFocus(rows(), rowFocusOf(document.activeElement), delta);
      return;
    }
    if (pane.kind === "beside") leavePane();
    pane.step(delta);
  };
  const back = () => {
    if (pane?.kind === "in-place") {
      pane.close();
      return;
    }
    if (leavePane()) return;
    const row = rowFocusOf(document.activeElement);
    if (row === document.activeElement) row?.blur();
    else row?.focus();
  };
  useRegisterCommands(
    appCatalog,
    context,
    LIST_CONTEXTS[context]({
      moreGroup,
      onShowMore,
      hasRows: groups.some((group) => group.rows.length > 0),
      place,
      pane,
      selectedRow,
      move,
      back,
      levelOut,
    })
  );
  return (
    <ListView
      aria-label={label}
      groups={viewGroups(groups, onShowMore)}
      onBlur={leave}
      onFocus={(event) => setInHand(groupOf(event.target))}
      ref={listRef}
    />
  );
}
