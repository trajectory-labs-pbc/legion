import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import type { ReactNode } from "react";

import { type DeliveryFreshness, useSourceFreshness } from "@/data/delivery";

/**
 * The foot line of a delivery page: each source with how long ago it was checked, as upstream's
 * `SourceFreshness` names them. A source whose check failed or went stale is red, with its error
 * in the text and on hover. While the page's live socket is open its reconciled and event sources
 * say Live, and Reconnecting in red while it is lost. The ages move each second. They are not a
 * live region: a hidden status line speaks only when a source turns red or recovers. It stays at
 * the panel's foot, under the page that scrolls, so a red source stays in sight.
 */
export function SourceFreshness({
  freshness,
  readAtMs,
}: {
  freshness: DeliveryFreshness;
  /** When the page was last answered, which is when Dispatch's issues and the agents were read. */
  readAtMs: number;
}): ReactNode {
  const rows = useSourceFreshness(freshness, readAtMs);
  const red = rows.filter((row) => row.red);
  return (
    <section
      aria-label="Source freshness"
      className="shrink-0 border-t border-border px-gutter py-2"
      data-slot="source-freshness"
    >
      <Text
        className="flex flex-wrap items-center gap-x-4 gap-y-1"
        render={<div />}
        size="caption"
        tone="muted"
      >
        {rows.map((row) => (
          <span
            className={cn("flex max-w-144 min-w-0 items-center gap-1.5", row.red && "text-danger")}
            data-red={row.red ? "" : undefined}
            data-source={row.name}
            key={row.name}
            title={row.detail}
          >
            <span
              aria-hidden
              className={cn("size-1.5 shrink-0 rounded-full", row.red ? "bg-danger" : "bg-success")}
            />
            <span className="truncate">{row.text}</span>
          </span>
        ))}
      </Text>
      <p className="sr-only" role="status">
        {red.length === 0
          ? "Every source is current."
          : `Not current: ${red.map((row) => row.detail).join("; ")}`}
      </p>
    </section>
  );
}
