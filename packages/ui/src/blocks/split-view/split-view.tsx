import {
  type ComponentProps,
  type RefObject,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "#registry/legion/lib/utils";

/** The list's bounds and step in px, the ones the theme's `split-list-{320..1440..8}` draws. */
const LIST_MIN = 320;
const LIST_MAX = 1440;
const LIST_STEP = 8;

/** The width of the list that the theme draws nearest to `width`. */
const drawnWidth = (width: number) =>
  Math.min(LIST_MAX, Math.max(LIST_MIN, Math.round(width / LIST_STEP) * LIST_STEP));

/**
 * A list and a pane side by side. With `split`, the first child is the list, then a
 * `SplitViewDivider`, then the pane. The list takes `listWidth`, less where the pane would get
 * narrower than the theme's `--split-pane`, and the pane takes the rest, so a wider window widens
 * the pane. Without it, one column. The children keep their places either way, so the list is never drawn anew.
 */
function SplitView({
  split,
  listWidth,
  className,
  ...props
}: ComponentProps<"div"> & {
  split: boolean;
  /** The list's width in px. */
  listWidth: number;
}) {
  return (
    <div
      className={cn(
        // While a drag is out, the pointer keeps the resize cursor and selects no text anywhere.
        "grid min-w-0 has-data-dragging:cursor-col-resize has-data-dragging:select-none",
        split ? `split-list-${drawnWidth(listWidth)}` : "grid-cols-[minmax(0,1fr)]",
        className
      )}
      data-slot="split-view"
      {...props}
    />
  );
}

/** The widest list the divider's split view can draw now, which leaves the pane the theme's
 *  `--split-pane` beside the line; undefined while the view has no width. */
function widestList(divider: HTMLElement): number | undefined {
  const grid = divider.parentElement;
  if (grid === null || grid.clientWidth <= 0) return undefined;
  const pane = Number.parseFloat(getComputedStyle(grid).getPropertyValue("--split-pane"));
  const room = grid.clientWidth - divider.offsetWidth - pane;
  return drawnWidth(Math.floor(room / LIST_STEP) * LIST_STEP);
}

/**
 * The list's width `by` px from `width` as drawn, held to what the divider's split view can draw.
 * A drag and the page's keys both move the line by it, so they start from the line the reader sees.
 */
function movedListWidth(divider: HTMLElement, width: number, by: number): number {
  const widest = widestList(divider) ?? LIST_MAX;
  return Math.min(widest, drawnWidth(Math.min(width, widest) + by));
}

/** `widestList` of `divider`, read again each time its split view changes size. */
function useWidestList(divider: RefObject<HTMLElement | null>): number | undefined {
  const [widest, setWidest] = useState<number>();
  useLayoutEffect(() => {
    const line = divider.current;
    const grid = line?.parentElement;
    if (line === null || grid === null || grid === undefined) return;
    const measure = () => setWidest(widestList(line));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [divider]);
  return widest;
}

/**
 * The 1 px line between the list and the pane, a window splitter for the list's width in px: a drag
 * moves it, and a double-click calls `onReset`. It takes the focus, and registers no key: the page's
 * commands move it while it has the focus.
 */
function SplitViewDivider({
  listWidth,
  onListWidth,
  onReset,
  className,
  ref,
  ...props
}: Omit<
  ComponentProps<"hr">,
  "onDoubleClick" | "onLostPointerCapture" | "onPointerDown" | "onPointerMove"
> & {
  listWidth: number;
  /** The width a drag asks for, held to what the split view can draw. */
  onListWidth: (next: number) => void;
  onReset: () => void;
}) {
  const line = useRef<HTMLHRElement>(null);
  useImperativeHandle<HTMLHRElement | null, HTMLHRElement | null>(ref, () => line.current);
  const widest = useWidestList(line);
  const drawn = Math.min(drawnWidth(listWidth), widest ?? LIST_MAX);
  // The press's place; the capture ends by itself at the release or a cancel.
  const [drag, setDrag] = useState<{ pointer: number; x: number; width: number }>();
  return (
    <hr
      {...props}
      aria-orientation="vertical"
      aria-valuemax={widest}
      aria-valuemin={LIST_MIN}
      aria-valuenow={drawn}
      aria-valuetext={`List ${drawn} px wide`}
      className={cn(
        // A 9 px press target from the line into the pane, off the list's scrollbar, with the
        // package's focus outline drawn on it. A hover darkens the line; a drag colours it.
        "relative m-0 h-full w-px overflow-visible cursor-col-resize touch-none border-0 bg-border outline-none before:absolute before:inset-y-0 before:left-0 before:-right-2 before:z-raised hover:bg-input focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-focus data-dragging:bg-focus",
        className
      )}
      data-dragging={drag === undefined ? undefined : ""}
      data-slot="split-view-divider"
      onDoubleClick={onReset}
      onLostPointerCapture={() => setDrag(undefined)}
      onPointerDown={(event) => {
        // A split view with no width yet has no line to move.
        if (event.button !== 0 || widestList(event.currentTarget) === undefined) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ pointer: event.pointerId, x: event.clientX, width: drawn });
      }}
      onPointerMove={(event) => {
        if (drag?.pointer !== event.pointerId) return;
        onListWidth(movedListWidth(event.currentTarget, drag.width, event.clientX - drag.x));
      }}
      ref={line}
      tabIndex={0}
    />
  );
}

export { movedListWidth, SplitView, SplitViewDivider };
