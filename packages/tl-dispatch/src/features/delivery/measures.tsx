import { MetricFigure } from "@legion/ui/blocks/metric-grid";
import { Badge } from "@legion/ui/components/badge";
import { type BarPoint, BarSeries } from "@legion/ui/components/bar-series";
import { Text } from "@legion/ui/components/text";
import type { ComponentProps, ReactNode } from "react";

import { isDeliveryNotConfigured } from "@/data/delivery";
import type { Read } from "@/data/read";
import { DashboardSkeleton } from "@/loading/page-skeleton";
import { PageLink } from "@/navigation/page-link";
import { safeExternalHref } from "@/navigation/references";
import { routes } from "@/navigation/routes";
import { ReadView } from "@/parts/read-view";
import { ViewHeader } from "@/parts/view-header";

// The parts Delivery and Pipeline share: the header, the read, the figures and the bars.

const NONE = "No data";

/** A duration in minutes as a reader says it: "42 min", "3.5 h", "2.1 d". */
export function minutesText(minutes: number | null): string {
  if (minutes === null) return NONE;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 24 * 60) return `${(minutes / 60).toFixed(1)} h`;
  return `${(minutes / (24 * 60)).toFixed(1)} d`;
}

/** A rate from 0 to 1 as a whole percentage. */
export function percentText(rate: number | null): string {
  return rate === null ? NONE : `${Math.round(rate * 100)}%`;
}

/** The card's verdict on its target: met, missed, or nothing to judge. */
export function Verdict({ met }: { met: boolean | null | undefined }): ReactNode {
  if (met === null || met === undefined) return null;
  return met ? <Badge variant="success">Met</Badge> : <Badge variant="danger">Missed</Badge>;
}

/** Whether a value meets its target, where `higher` says which side is good. */
export function judged(
  value: number,
  target: number | undefined,
  higher: boolean
): BarPoint["kind"] {
  if (target === undefined) return "neutral";
  return (higher ? value >= target : value <= target) ? "met" : "missed";
}

/** One bar a day: its value, judged on the target. The day still running is drawn in the same
 *  tones; its text says so far. */
export function dayPoints<Day extends { day: string; partial: boolean }>(
  days: readonly Day[] | null,
  value: (day: Day) => number | null,
  text: (value: number) => string,
  { target, higher }: { target?: number; higher: boolean }
): BarPoint[] {
  return (days ?? []).map((day) => {
    const v = value(day);
    const label = `${day.day}: ${v === null ? "nothing measured" : text(v)}${day.partial ? " (so far)" : ""}`;
    return v === null
      ? { kind: "empty", label }
      : { kind: judged(v, target, higher), label, value: v };
  });
}

/** One tone of a chart's key: its swatch, then its word. */
export function KeyTone({
  swatch,
  round = false,
  children,
}: {
  swatch: string;
  /** A dot, as a merge's colour is drawn, where a tone is a square. */
  round?: boolean;
  children: ReactNode;
}): ReactNode {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className={`${round ? "size-2 shrink-0 rounded-full" : "size-2 shrink-0"} ${swatch}`}
      />
      {children}
    </span>
  );
}

/** The line under a delivery page's header: its days and when Dispatch answered, then `end`, such
 *  as the sources' freshness, after a dot. */
export function DaysLine({
  slot,
  end,
  children,
}: {
  slot: string;
  end?: ReactNode;
  children: ReactNode;
}): ReactNode {
  return (
    <Text
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 px-gutter pt-3"
      data-slot={slot}
      render={<div />}
      size="caption"
      tone="muted"
    >
      <span>{children}</span>
      {end === undefined ? null : (
        <>
          <span aria-hidden>·</span>
          {end}
        </>
      )}
    </Text>
  );
}

/** The fewest pixels a day with a count above 0 is high, so one deploy is a bar, not a dash. */
export const LEAST_BAR = 4;

/** One bar a day for a count with no verdict a day, on a scale of its own largest day: a day of 0
 *  is the empty stub, quieter than any bar. */
export function countPoints<Day extends { day: string; partial: boolean }>(
  days: readonly Day[] | null,
  value: (day: Day) => number,
  text: (value: number) => string
): BarPoint[] {
  return (days ?? []).map((day) => {
    const v = value(day);
    const label = `${day.day}: ${text(v)}${day.partial ? " (so far)" : ""}`;
    return v === 0 ? { kind: "empty", label } : { kind: "neutral", label, value: v };
  });
}

/** A card's figure: its value with its unit word and second line, under its label when it has
 *  one. With nothing measured it is "No data" in muted body text, with no unit word and no second
 *  line. */
export function Figure({
  label,
  value,
  unit,
  secondary,
}: {
  /** The figure's term, where a card holds more than one, such as "Today". */
  label?: string;
  /** `minutesText` or `percentText`, whose "No data" is the case with nothing measured. */
  value: string;
  unit?: string;
  secondary?: string;
}): ReactNode {
  if (value === NONE) {
    const none = (
      <Text render={<p />} tone="muted">
        {NONE}
      </Text>
    );
    if (label === undefined) return none;
    return (
      <dl className="min-w-0" data-slot="metric-figure">
        <Text render={<dt />} size="caption" tone="muted">
          {label}
        </Text>
        <dd>{none}</dd>
      </dl>
    );
  }
  return <MetricFigure label={label} secondary={secondary} unit={unit} value={value} />;
}

/** The chart's place at a card's foot. Every card in a grid draws one, with its chart or empty, so
 *  the cards in a row keep the same parts at the same heights. */
export function ChartSlot({ children }: { children?: ReactNode }): ReactNode {
  return (
    <div className="mt-auto h-7" data-slot="chart-slot">
      {children}
    </div>
  );
}

/** A card's day bars in its chart slot, which stays empty when there is no day to draw. */
export function DayBars({
  points,
  floor,
  target,
  least,
  label,
}: {
  points: readonly BarPoint[];
  floor: number;
  target?: number;
  least?: number;
  label: string;
}): ReactNode {
  return (
    <ChartSlot>
      {points.length === 0 ? null : (
        <BarSeries floor={floor} label={label} least={least} points={points} target={target} />
      )}
    </ChartSlot>
  );
}

/** The header both pages draw, with Delivery and Pipeline as its tabs. Both are dashboards, so
 *  it shows no count (FR3). `end` is the page's own control, such as its window. */
export function DeliveryHeader({
  current,
  end,
}: {
  current: "delivery" | "pipeline";
  end?: ReactNode;
}): ReactNode {
  return (
    <ViewHeader
      end={end}
      tabs={[
        {
          label: "Timeline",
          link: <PageLink page={routes.delivery.delivery} />,
          current: current === "delivery",
        },
        {
          label: "Pipeline",
          link: <PageLink page={routes.delivery.pipeline} />,
          current: current === "pipeline",
        },
      ]}
      title="Delivery"
    />
  );
}

/** Whether Dispatch refused `read` because it has no delivery settings. The refusal is kept while
 *  the read is tried again, so what a page draws in its place stays. */
export function isNotSetUp<T>(read: Read<T>): boolean {
  return read.state === "error" && isDeliveryNotConfigured(read.error);
}

/** A delivery read: the cards' outlines while it loads, as the route's fallback draws them (ES4),
 *  `setUp` where Dispatch has no delivery settings, else the read. `noun` names one thing
 *  ("the pipeline"), so its failure says "it". */
export function DeliveryRead<T>({
  read,
  noun,
  setUp,
  children,
}: {
  read: Read<T>;
  noun: string;
  setUp: ReactNode;
  children: (data: T) => ReactNode;
}): ReactNode {
  if (read.state === "loading") return <DashboardSkeleton label={`Loading ${noun}`} />;
  if (isNotSetUp(read)) return setUp;
  return (
    <ReadView noun={noun} one read={read}>
      {children}
    </ReadView>
  );
}

/** A link to a page outside Dispatch, such as a run, in a new tab. An address that is not http or
 *  https opens nothing, so it draws a span. */
export function ExternalLink({
  href,
  ...props
}: Omit<ComponentProps<"a">, "href" | "rel" | "target"> & { href: string }): ReactNode {
  const safe = safeExternalHref(href);
  if (safe === null) return <span {...props} />;
  return <a {...props} href={safe} rel="noreferrer" target="_blank" />;
}
