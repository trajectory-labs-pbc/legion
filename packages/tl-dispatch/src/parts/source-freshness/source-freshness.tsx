import { Button } from "@legion/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@legion/ui/components/popover";
import { Text } from "@legion/ui/components/text";
import { cn } from "@legion/ui/lib/utils";
import { CircleXIcon } from "lucide-react";
import type { ReactNode } from "react";

import { type DeliveryFreshness, type SourceState, useSourceFreshness } from "@/data/delivery";

/** A source's dot, by its state. */
const DOT: Record<SourceState, string> = {
  stale: "bg-danger",
  unchecked: "bg-track",
  current: "bg-success",
};

const sources = (n: number) => `${n} ${n === 1 ? "source" : "sources"}`;

/** The line's one word on the sources: how many are not current, else how many have no check
 *  yet, else that all are current. */
function summary(stale: number, unchecked: number): string {
  if (stale > 0) return `${sources(stale)} not current`;
  if (unchecked > 0) return `${sources(unchecked)} not checked yet`;
  return "Sources current";
}

/**
 * The sources' freshness, as one entry at the end of the line under a delivery page's header:
 * how many sources are not current, in danger with its glyph, else how many have no check yet,
 * muted, else that all are current. It opens each source, as upstream's `SourceFreshness` names
 * them, with how long ago it was checked; a source whose check failed or went stale is red, with
 * its error in the text and on hover, and one with no check yet is muted. While the page's live
 * socket is open its reconciled and event sources say Live, and Reconnecting in red while it is
 * lost. The ages move each second. They are not a live region: a hidden status line speaks only
 * when a source changes state.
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
  const stale = rows.filter((row) => row.state === "stale");
  const unchecked = rows.filter((row) => row.state === "unchecked");
  const status = [
    stale.length === 0 ? "" : `Not current: ${stale.map((row) => row.detail).join("; ")}`,
    unchecked.length === 0
      ? ""
      : `Not checked yet: ${unchecked.map((row) => row.detail).join("; ")}`,
  ].filter((part) => part !== "");
  return (
    <section
      aria-label="Source freshness"
      className="inline-flex min-w-0"
      data-slot="source-freshness"
    >
      <Popover>
        <PopoverTrigger
          render={
            <Button
              className={stale.length > 0 ? "text-danger" : "text-muted-foreground"}
              size="xs"
              variant="link"
            />
          }
        >
          {stale.length > 0 ? <CircleXIcon aria-hidden /> : null}
          {summary(stale.length, unchecked.length)}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto max-w-144">
          <Text className="flex flex-col gap-1" render={<ul />} size="caption" tone="muted">
            {rows.map((row) => (
              <li
                className={cn("flex items-center gap-1.5", row.state === "stale" && "text-danger")}
                data-red={row.state === "stale" ? "" : undefined}
                data-source={row.name}
                data-state={row.state}
                key={row.name}
                title={row.detail}
              >
                <span
                  aria-hidden
                  className={cn("size-1.5 shrink-0 rounded-full", DOT[row.state])}
                />
                {row.text}
              </li>
            ))}
          </Text>
        </PopoverContent>
      </Popover>
      <p className="sr-only" role="status">
        {status.length === 0 ? "Every source is current." : status.join(". ")}
      </p>
    </section>
  );
}
