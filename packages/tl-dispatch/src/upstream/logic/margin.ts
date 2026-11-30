// Upstream's margin logic: the model its sheet draws (the reads, the threads in the document's
// order, the selection, the landing and the compose), and the column's widths.
export type { MarginSheetModel } from "@upstream-dispatch/features/margin/MarginSheet";
export {
  clampMarginWidth,
  DEFAULT_MARGIN_WIDTH,
  MARGIN_WIDTH_STEP,
  MIN_MARGIN_WIDTH,
  maxMarginWidth,
} from "@upstream-dispatch/features/margin/margin-width";
export type { MarginTab } from "@upstream-dispatch/features/margin/useMarginItems";
export { useMarginSheet } from "@upstream-dispatch/features/margin/useMarginSheet";
