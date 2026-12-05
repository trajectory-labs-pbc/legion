import { AttentionMark } from "@legion/ui/components/attention-mark";
import type { ComponentProps } from "react";

export const NEEDS_YOU = "Needs you";

export const needsYouLabel = (count: number) => `${NEEDS_YOU}: ${count}`;

export function NeedsYouMark({
  count,
  ...props
}: Omit<ComponentProps<typeof AttentionMark>, "label">) {
  if (count === 0) return null;
  return <AttentionMark count={count} label={needsYouLabel(count)} {...props} />;
}
