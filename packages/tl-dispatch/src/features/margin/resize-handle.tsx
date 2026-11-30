import { type ReactNode, useRef } from "react";

import {
  clampMarginWidth,
  DEFAULT_MARGIN_WIDTH,
  MARGIN_WIDTH_STEP,
  MIN_MARGIN_WIDTH,
  maxMarginWidth,
} from "@/data/margin";

/**
 * The margin's resize handle at its left edge, as upstream's column has it: dragged, pressed with
 * the left and right arrows (24 px a press), or double-pressed back to 384 px. The width stays
 * between 280 px and 60 % of the window, and the shell keeps it.
 */
export function ResizeHandle({
  width,
  onWidthChange,
}: {
  width: number;
  onWidthChange: (width: number) => void;
}): ReactNode {
  const pointer = useRef<{ id: number; startWidth: number; startX: number } | undefined>(undefined);
  const set = (next: number) => onWidthChange(clampMarginWidth(next));
  return (
    <hr
      aria-controls="review-margin"
      aria-label="Resize margin"
      aria-orientation="vertical"
      aria-valuemax={maxMarginWidth()}
      aria-valuemin={MIN_MARGIN_WIDTH}
      aria-valuenow={width}
      className="absolute top-0 -left-1 z-20 h-full w-2 cursor-col-resize border-0 border-l border-border focus-visible:outline-2 focus-visible:outline-focus"
      onDoubleClick={() => set(DEFAULT_MARGIN_WIDTH)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        set(width + (event.key === "ArrowLeft" ? MARGIN_WIDTH_STEP : -MARGIN_WIDTH_STEP));
      }}
      onPointerCancel={(event) => {
        if (pointer.current?.id === event.pointerId) pointer.current = undefined;
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        pointer.current = { id: event.pointerId, startWidth: width, startX: event.clientX };
      }}
      onPointerMove={(event) => {
        const held = pointer.current;
        if (held?.id !== event.pointerId) return;
        set(held.startWidth + held.startX - event.clientX);
      }}
      onPointerUp={(event) => {
        if (pointer.current?.id !== event.pointerId) return;
        pointer.current = undefined;
        event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      tabIndex={0}
    />
  );
}
