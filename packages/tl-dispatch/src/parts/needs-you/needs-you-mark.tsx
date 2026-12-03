import { AttentionMark } from "@legion/ui/components/indicator/attention-mark";
import type { ComponentProps } from "react";

/** The name of what waits on the reader. */
export const NEEDS_YOU = "Needs you";

/** The one wording of what waits on the reader. */
export const needsYouLabel = (count: number) => `${NEEDS_YOU}: ${count}`;

/** What waits on the reader, in the one mark and the one wording; nothing at zero. */
export function NeedsYouMark({
  count,
  ...props
}: Omit<ComponentProps<typeof AttentionMark>, "label">) {
  if (count === 0) return null;
  return <AttentionMark count={count} label={needsYouLabel(count)} {...props} />;
}
