import { type ComponentProps, useState } from "react";
import { cn } from "#registry/legion/lib/utils";

/** The pane's bounds in whole percents, the ones the theme's `split-pane-{30..80}` draws. */
const MIN = 30;
const MAX = 80;

const panePercent = (share: number) => Math.min(MAX, Math.max(MIN, Math.round(share * 100)));

/**
 * With `split`, the first child is the list, then a `SplitViewDivider`, then the pane; the list
 * keeps at least the `--split-list` width. The children keep their places either way, so the list
 * is never drawn anew.
 */
function SplitView({
  split,
  share,
  className,
  ...props
}: ComponentProps<"div"> & {
  split: boolean;
  share: number;
}) {
  return (
    <div
      className={cn(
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
 * A share held to this keeps the share kept and the line in agreement, so a key or a drag back
 * moves the line at once.
 */
function drawableMax(divider: HTMLElement): number {
  const grid = divider.parentElement;
  const span = grid?.clientWidth ?? 0;
  if (grid === null || span <= 0) return 1;
  const floor = Number.parseFloat(getComputedStyle(grid).getPropertyValue("--split-list"));
  return Number.isFinite(floor) ? 1 - floor / span : 1;
}

/** Takes the focus, and registers no key: the page's commands move it while it has the focus. */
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
        // package's focus outline drawn on it.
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
