import { type ComponentProps, useState } from "react";
import { cn } from "#registry/legion/lib/utils";

/** The pane's bounds in whole percents, the ones the theme's `split-pane-{30..80}` draws. */
const MIN = 30;
const MAX = 80;

/** The pane's whole percent of a split view's width that the theme's `split-pane-*` draws. */
const panePercent = (share: number) => Math.min(MAX, Math.max(MIN, Math.round(share * 100)));

/**
 * A list and a pane side by side. With `split`, the first child is the list, then a
 * `SplitViewDivider`, then the pane, which takes `share` of the width, held to 30 % to 80 %; the
 * list keeps at least the `--split-list` width. Without it, one column. The children keep their
 * places either way, so the list is never drawn anew.
 */
function SplitView({
  split,
  share,
  className,
  ...props
}: ComponentProps<"div"> & {
  split: boolean;
  /** The pane's share of the width, from 0 to 1. */
  share: number;
}) {
  return (
    <div
      className={cn(
        // While a drag is out, the pointer keeps the resize cursor and selects no text anywhere.
        "grid min-w-0 has-data-dragging:cursor-col-resize has-data-dragging:select-none",
        split ? `split-pane-${panePercent(share)}` : "grid-cols-[minmax(0,1fr)]",
        className
      )}
      data-slot="split-view"
      {...props}
    />
  );
}

/**
 * The largest share the divider's split view can draw now, the one that leaves the list its
 * `--split-list`; 1 when the view cannot be measured. A share held to it keeps the share kept and
 * the line in agreement, so a key or a drag back moves the line at once.
 */
function drawableMax(divider: HTMLElement): number {
  const grid = divider.parentElement;
  const span = grid?.clientWidth ?? 0;
  if (grid === null || span <= 0) return 1;
  const floor = Number.parseFloat(getComputedStyle(grid).getPropertyValue("--split-list"));
  return Number.isFinite(floor) ? 1 - floor / span : 1;
}

/**
 * The 1 px line between the list and the pane, a window splitter for a share from 30 % to
 * 80 %: a drag moves it, and a double-click calls `onReset`. It takes the focus, and registers no key: the page's commands
 * move it while it has the focus.
 */
function SplitViewDivider({
  share,
  onShare,
  onReset,
  className,
  ...props
}: Omit<
  ComponentProps<"hr">,
  "onDoubleClick" | "onLostPointerCapture" | "onPointerDown" | "onPointerMove"
> & {
  share: number;
  /** The share a drag asks for, held to `drawableMax`, not yet to 30 % and 80 %. */
  onShare: (next: number) => void;
  onReset: () => void;
}) {
  // Measured once at the press; the capture ends by itself at the release or a cancel.
  const [drag, setDrag] = useState<{
    pointer: number;
    x: number;
    share: number;
    span: number;
    cap: number;
  }>();
  return (
    <hr
      {...props}
      aria-orientation="vertical"
      aria-valuemax={MAX}
      aria-valuemin={MIN}
      aria-valuenow={Math.round(share * 100)}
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
        const span = event.currentTarget.parentElement?.clientWidth ?? 0;
        // A grid with no width yet would make each move a division by zero.
        if (event.button !== 0 || span <= 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const cap = drawableMax(event.currentTarget);
        setDrag({
          pointer: event.pointerId,
          x: event.clientX,
          share: Math.min(share, cap),
          span,
          cap,
        });
      }}
      onPointerMove={(event) => {
        if (drag?.pointer !== event.pointerId) return;
        // The pane is on the right, so the line moving left widens it.
        onShare(Math.min(drag.cap, drag.share + (drag.x - event.clientX) / drag.span));
      }}
      tabIndex={0}
    />
  );
}

export { drawableMax, SplitView, SplitViewDivider };
