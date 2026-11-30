// The margin's model, read through upstream's logic: what its column draws and the widths it takes.
import type { Ask } from "@/upstream/contract";

export {
  clampMarginWidth,
  DEFAULT_MARGIN_WIDTH,
  MARGIN_WIDTH_STEP,
  type MarginSheetModel,
  type MarginTab,
  MIN_MARGIN_WIDTH,
  maxMarginWidth,
  useMarginSheet,
} from "@/upstream/logic/margin";

/** Where a mark stands in its document, as the document reports it to the margin. */
interface Placed {
  readonly pos: number;
}

/**
 * The open asks in the document's order: by where each one's mark stands, then the asks whose
 * mark the document has not placed, in the order they came.
 */
export function asksInOrder(
  asks: readonly Ask[],
  placements: ReadonlyMap<string, Placed>
): readonly Ask[] {
  const at = (ask: Ask) => {
    const mark = ask.anchor?.mark_id;
    return mark === undefined ? undefined : placements.get(mark)?.pos;
  };
  return asks
    .map((ask, index) => ({ ask, index, pos: at(ask) }))
    .sort((a, b) => {
      if (a.pos !== undefined && b.pos !== undefined && a.pos !== b.pos) return a.pos - b.pos;
      if (a.pos === undefined && b.pos !== undefined) return 1;
      if (a.pos !== undefined && b.pos === undefined) return -1;
      return a.index - b.index;
    })
    .map(({ ask }) => ask);
}

/**
 * The ask one step from `current` in `order`, going round at either end: the first (or the last,
 * going back) when `current` is none of them.
 */
export function stepAsk(
  order: readonly Ask[],
  current: string | undefined,
  step: 1 | -1
): Ask | undefined {
  if (order.length === 0) return undefined;
  const at = order.findIndex((ask) => ask.id === current);
  if (at === -1) return step === 1 ? order[0] : order[order.length - 1];
  return order[(at + step + order.length) % order.length];
}
