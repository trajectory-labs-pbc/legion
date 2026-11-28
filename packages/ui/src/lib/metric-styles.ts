// Class names the metric grid and its skeleton share.

/** The metric grid's columns, which follow the grid's own width, not the window's: one, then two,
 *  three or six where each card keeps 13.25rem (212 px) beside the 12 px gaps. */
export const metricColumnsClass =
  "grid grid-cols-1 gap-3 @min-[27.25rem]:grid-cols-2 @min-[41.25rem]:grid-cols-3 @min-[83.25rem]:grid-cols-6";

/** A metric card's outline: its corner and its edge. */
export const metricCardOutlineClass = "rounded-lg border border-border";
