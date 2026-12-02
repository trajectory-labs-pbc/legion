import { cn } from "cn";
import { type ComponentProps, useState } from "react";

/**
 * A list and a pane side by side. With `split`, the first child is the list, then a
 * `SplitViewDivider`, then the pane, which takes `share` of the width; the list keeps at least
 * the `split-list` width. Without it, one column. The children keep their places either way, so
 * the list is never drawn anew.
 */
function SplitView({
  split,
  share,
  className,
  style,
  ...props
}: ComponentProps<"div"> & {
  split: boolean;
  /** The pane's share of the width, from 0 to 1. */
  share: number;
}) {
  return (
    <div
      className={cn("grid min-w-0", className)}
      data-slot="split-view"
      style={{
        ...style,
        gridTemplateColumns: split
          ? `minmax(var(--spacing-split-list), ${1 - share}fr) auto minmax(0, ${share}fr)`
          : "minmax(0, 1fr)",
      }}
      {...props}
    />
  );
}

/**
 * The 1 px line between the list and the pane, a window splitter: a drag moves it, and a
 * double-click calls `onReset`. It takes the focus, and registers no key: the page's commands
 * move it while it has the focus.
 */
function SplitViewDivider({
  share,
  min,
  max,
  onShare,
  onReset,
  className,
  ...props
}: Omit<ComponentProps<"hr">, "onDoubleClick" | "onPointerDown" | "onPointerMove"> & {
  share: number;
  min: number;
  max: number;
  /** The share a drag asks for, not yet held to `min` and `max`. */
  onShare: (next: number) => void;
  onReset: () => void;
}) {
  // Set at the press; the capture ends by itself at the release or a cancel.
  const [drag, setDrag] = useState<{ pointer: number; share: number; x: number }>();
  return (
    <hr
      aria-orientation="vertical"
      aria-valuemax={Math.round(max * 100)}
      aria-valuemin={Math.round(min * 100)}
      aria-valuenow={Math.round(share * 100)}
      className={cn(
        // A 9 px press target over the 1 px line, which the focus and a drag colour.
        "relative m-0 h-full w-px cursor-col-resize touch-none border-0 bg-border outline-none before:absolute before:inset-y-0 before:-inset-x-1 hover:bg-focus focus-visible:bg-focus data-[dragging]:bg-focus",
        className
      )}
      data-dragging={drag === undefined ? undefined : ""}
      data-slot="split-view-divider"
      onDoubleClick={onReset}
      onLostPointerCapture={() => setDrag(undefined)}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ pointer: event.pointerId, share, x: event.clientX });
      }}
      onPointerMove={(event) => {
        const span = event.currentTarget.parentElement?.clientWidth ?? 0;
        // A grid with no width yet would make each move a division by zero.
        if (drag?.pointer !== event.pointerId || span <= 0) return;
        // The pane is on the right, so the line moving left widens it.
        onShare(drag.share + (drag.x - event.clientX) / span);
      }}
      tabIndex={0}
      {...props}
    />
  );
}

export { SplitView, SplitViewDivider };
