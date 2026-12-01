import { ListView, type ListViewGroup } from "@legion/ui/blocks/list-view";
import {
  type FocusEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import { defineActions } from "@/commands/actions";
import { appCatalog } from "@/commands/app-catalog";
import { useRegisterCommands } from "@/commands/use-register-commands";
import { closestMatching, roveFocus } from "@/upstream/shell";

/** A group of a `List`: its `end` is its Show more, there while rows wait behind it. */
export type ListGroup = ListViewGroup;

/** Beside a reading pane, the keys move the row the pane shows, and the focus stays put. */
export interface ListPane {
  /** Selects the row `delta` rows from the selected one. */
  step: (delta: 1 | -1) => void;
  /** The pane, from which `j`, `k` and Escape first bring the focus back to the selected row. */
  region: RefObject<HTMLElement | null>;
  /** The link `o` follows, the page of the row the pane shows; null while it draws none. */
  openLink: () => HTMLElement | null;
}

/** A row of `list-row`, and the part of it that takes the focus and the click. */
const ROW = '[data-slot="list-row"]';
const ROW_FOCUS = '[data-slot="list-row-content"]';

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

/** The place of the focus, read again on each move of it. */
function useFocusPlace(
  list: RefObject<HTMLElement | null>,
  pane: RefObject<HTMLElement | null> | undefined
): FocusPlace {
  const [place, setPlace] = useState<FocusPlace>("outside");
  useEffect(() => {
    const read = () => setPlace(placeOf(list.current, pane?.current ?? null));
    read();
    // A focus that leaves for nothing fires no `focusin`, so `focusout` reads it too.
    document.addEventListener("focusin", read);
    document.addEventListener("focusout", read);
    return () => {
      document.removeEventListener("focusin", read);
      document.removeEventListener("focusout", read);
    };
  }, [list, pane]);
  return place;
}

interface ListActions {
  /** The group in hand, which holds the focus, while rows wait behind its Show more. */
  more: string | undefined;
  onShowMore: (key: string) => void;
  hasRows: boolean;
  place: FocusPlace;
  pane: ListPane | undefined;
  /** Moves the row in hand one step: the pane's row, else the focus. */
  move: (delta: 1 | -1) => void;
  back: () => void;
}

const useListActions = defineActions(
  appCatalog,
  "inbox",
  ({ more, onShowMore, hasRows, place, pane, move, back }: ListActions) => {
    // Beside the pane the arrows move while the focus is anywhere in the list; without it, while
    // a row has the focus, so a control inside the row keeps its arrows.
    const arrows = pane === undefined ? place === "row" : place !== "pane" && place !== "outside";
    return {
      "show-more": {
        enabled: more !== undefined,
        run: () => {
          if (more !== undefined) onShowMore(more);
        },
      },
      "next-row": { enabled: hasRows, run: () => move(1) },
      "previous-row": { enabled: hasRows, run: () => move(-1) },
      "next-row-arrow": { enabled: hasRows && arrows, run: () => move(1) },
      "previous-row-arrow": { enabled: hasRows && arrows, run: () => move(-1) },
      "open-row": { enabled: pane !== undefined, run: () => pane?.openLink()?.click() },
      "back-to-row": {
        enabled: place === "row" || place === "in-row" || (pane !== undefined && place === "pane"),
        run: back,
      },
    };
  }
);

/** The group of the list item that holds `element`. */
const groupOf = (element: EventTarget | null) =>
  element instanceof HTMLElement
    ? element.closest<HTMLElement>("[data-list-group]")?.dataset.listGroup
    : undefined;

/** The focusable part of the row that holds `element`. */
const rowFocusOf = (element: Element | null) =>
  closestMatching(element, ROW)?.querySelector<HTMLElement>(ROW_FOCUS) ?? null;

/**
 * A page's list over `list-view`, with the list's commands, at upstream's meanings. `j` and `k`
 * move to the next and previous row, and so do the arrows while the focus is in the list. Beside
 * a reading pane they move the pane's row and the focus stays where it is, else they move the
 * focus. `o` opens the pane's row's page. Escape brings the focus back to the row from inside it
 * or from the pane, then leaves the row. `Shift+→` draws more rows of the group in hand, the one
 * that holds the focus. A command is off while it has nothing to act on, so its key stays the
 * browser's.
 */
export function List({
  label,
  groups,
  onShowMore,
  pane,
}: {
  label: string;
  groups: readonly ListGroup[];
  onShowMore: (key: string) => void;
  pane?: ListPane;
}): ReactNode {
  const listRef = useRef<HTMLUListElement>(null);
  const [inHand, setInHand] = useState<string | undefined>(undefined);
  const place = useFocusPlace(listRef, pane?.region);
  const leave = (event: FocusEvent<HTMLUListElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setInHand(undefined);
  };
  const more = groups.find((group) => group.key === inHand && group.end !== undefined)?.key;
  const rows = () => [...(listRef.current?.querySelectorAll<HTMLElement>(ROW_FOCUS) ?? [])];
  const selectedRow = () =>
    listRef.current?.querySelector<HTMLElement>(`${ROW}[data-current] ${ROW_FOCUS}`) ?? null;
  const move = (delta: 1 | -1) => {
    if (pane === undefined) {
      roveFocus(rows(), rowFocusOf(document.activeElement), delta);
      return;
    }
    if (placeOf(listRef.current, pane.region.current) === "pane") selectedRow()?.focus();
    pane.step(delta);
  };
  const back = () => {
    if (pane !== undefined && placeOf(listRef.current, pane.region.current) === "pane") {
      selectedRow()?.focus();
      return;
    }
    const row = rowFocusOf(document.activeElement);
    if (row === document.activeElement) row?.blur();
    else row?.focus();
  };
  useRegisterCommands(
    appCatalog,
    "inbox",
    useListActions({
      more,
      onShowMore,
      hasRows: groups.some((group) => group.rows.length > 0),
      place,
      pane,
      move,
      back,
    })
  );
  return (
    <ListView
      aria-label={label}
      groups={groups}
      onBlur={leave}
      onFocus={(event) => setInHand(groupOf(event.target))}
      ref={listRef}
    />
  );
}
