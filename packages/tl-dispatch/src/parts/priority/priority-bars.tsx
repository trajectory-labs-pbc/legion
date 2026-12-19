import { BarsGlyph, type BarsLevel } from "@legion/ui/components/bars-glyph";
import type { ComponentProps, ReactNode } from "react";

import type { AskUrgency, IssuePriority } from "@/data/priority";

export type Rank = { priority: IssuePriority | null } | { urgency: AskUrgency };

const PRIORITY: Record<IssuePriority, BarsLevel> = { 0: 4, 1: 3, 2: 2, 3: 1 };
const URGENCY: Record<AskUrgency, BarsLevel> = { blocking: 4, high: 3, med: 2, low: 1 };

export function barsLevel(rank: Rank): BarsLevel {
  if ("urgency" in rank) return URGENCY[rank.urgency];
  return rank.priority === null ? 0 : PRIORITY[rank.priority];
}

export function PriorityBars({
  rank,
  ...props
}: Omit<ComponentProps<typeof BarsGlyph>, "level"> & { rank: Rank }): ReactNode {
  return <BarsGlyph level={barsLevel(rank)} {...props} />;
}
