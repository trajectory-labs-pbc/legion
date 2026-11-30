import { MetricCard, MetricGrid } from "@legion/ui/blocks/metric-grid";
import { EmptyState } from "@legion/ui/blocks/states";
import { type BarKind, type BarPoint, BarSeries } from "@legion/ui/components/bar-series";
import { Button } from "@legion/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@legion/ui/components/collapsible";
import { FoldMark } from "@legion/ui/components/fold-mark";
import { Heading } from "@legion/ui/components/heading";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { RocketIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

import {
  type DeliveryLeadTimeTiming,
  type DeliveryPipelineResponse,
  type DeliveryTiming,
  usePipeline,
  usePipelineAnsweredAt,
} from "@/data/delivery";
import { usePageSearch } from "@/navigation/hooks";
import { PageLink } from "@/navigation/page-link";
import { routes } from "@/navigation/routes";
import { SourceFreshness } from "@/parts/source-freshness";
import { useDocumentTitle } from "@/upstream/shell";
import {
  ChartSlot,
  DaysLine,
  DeliveryHeader,
  DeliveryRead,
  ExternalLink,
  Figure,
  KeyTone,
  minutesText,
  percentText,
  Verdict,
} from "./measures";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const ANSWERED = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** A UTC day as a reader names it: "Nov 27". */
const dayText = (day: string) => DAY.format(new Date(`${day}T00:00:00Z`));

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A day's or the week's median, p90 and count, as a run card's and a job's figures read them. */
interface Spread {
  readonly median_minutes: number | null;
  readonly p90_minutes: number | null;
  readonly n: number;
}

/** A spread's day: its UTC day and whether it is still running. */
type SpreadDay = Spread & { readonly day: string; readonly partial: boolean };

/** Whether a duration meets its target: strictly under it, as upstream judges it. */
const verdict = (minutes: number, target: number | undefined): BarKind =>
  target === undefined ? "neutral" : minutes < target ? "met" : "missed";

/** Each day's median as a bar with its p90 faint behind it, each judged on the target when there
 *  is one, and each day's text saying both and how many `noun` it counts. */
function spreadPoints(
  days: readonly SpreadDay[] | null,
  noun: string,
  target?: number
): BarPoint[] {
  return (days ?? []).map((day) => {
    const so = day.partial ? " (today, so far)" : "";
    const { median_minutes: median, p90_minutes: p90 } = day;
    if (median === null || p90 === null) {
      return { kind: "empty", label: `${dayText(day.day)}${so}: no ${noun}` };
    }
    return {
      kind: verdict(median, target),
      label: `${dayText(day.day)}${so}: median ${minutesText(median)}, p90 ${minutesText(p90)}, ${count(day.n, noun.replace(/s$/, ""), noun)}`,
      value: median,
      behind: { value: p90, kind: verdict(p90, target) },
    };
  });
}

/** The days' medians and p90s as one chart; its place stays when there is no day to draw. */
function SpreadBars({
  days,
  noun,
  target,
  label,
}: {
  days: readonly SpreadDay[] | null;
  noun: string;
  target?: number;
  label: string;
}): ReactNode {
  const points = spreadPoints(days, noun, target);
  return (
    <div className="h-9" data-slot="spread-slot">
      {points.length === 0 ? null : (
        <BarSeries floor={1} label={label} points={points} size="lg" target={target} />
      )}
    </div>
  );
}

/** A spread's figure: its median, then its p90 and its count. */
function SpreadFigure({
  label,
  spread,
  noun,
}: {
  label: string;
  spread: Spread | undefined;
  noun: string;
}): ReactNode {
  const n = spread?.n ?? 0;
  return (
    <Figure
      label={label}
      secondary={`p90 ${minutesText(spread?.p90_minutes ?? null)} · ${count(n, noun.replace(/s$/, ""), noun)}`}
      unit="median"
      value={minutesText(spread?.median_minutes ?? null)}
    />
  );
}

/** A share with the counts it is of: "75% (3 of 4)". */
const successText = (cell: { success: number; failure: number; success_rate: number | null }) =>
  `${percentText(cell.success_rate)} (${cell.success} of ${cell.success + cell.failure})`;

/**
 * A workflow's or a deploy job's card: today's and the seven days' median, p90 and runs, each
 * day's median with its p90 behind it, today's and the seven days' success with their counts,
 * each day's success as a bar, and the cancelled runs, counted beside the success, not in it.
 * With no run in the seven days the success line says so, not a share of nothing.
 */
function RunCard({
  title,
  detail,
  timing,
}: {
  title: string;
  detail: string;
  timing: DeliveryTiming;
}): ReactNode {
  const { total } = timing;
  const days = timing.days ?? [];
  const today = days.at(-1);
  return (
    <MetricCard detail={detail} title={title}>
      <div className="grid grid-cols-2 gap-2">
        <SpreadFigure label="Today" noun="runs" spread={today} />
        <SpreadFigure label="Last 7 days" noun="runs" spread={total} />
      </div>
      <SpreadBars days={days} label={`${title}, median and p90 each day`} noun="runs" />
      <Text data-slot="pipeline-success" render={<p />} size="caption" tone="muted">
        {total.n === 0
          ? "No runs in 7 days"
          : `Success today ${today === undefined ? percentText(null) : successText(today)}, 7 days ${successText(total)}`}
      </Text>
      <ChartSlot>
        {days.length === 0 ? null : (
          <BarSeries
            floor={1}
            label={`${title}, success each day`}
            points={days.map((day) => {
              const so = day.partial ? " (today, so far)" : "";
              const label = `${dayText(day.day)}${so}: ${day.success_rate === null ? "no runs" : `${percentText(day.success_rate)} success`}`;
              return day.success_rate === null
                ? { kind: "empty", label }
                : { kind: "neutral", label, value: day.success_rate };
            })}
          />
        )}
      </ChartSlot>
      <Text render={<p />} size="caption" tone="muted">
        {total.cancelled} cancelled in 7 days, not counted
      </Text>
    </MetricCard>
  );
}

/**
 * A lead time's card, judged on its target as upstream judges it: merge to production on the
 * seven days' longest change, PR open to merge on their median, each strictly under the target.
 * It gives today's and the seven days' median, p90 and pull requests, each day's median and p90
 * against the dashed target, and the judged value today and over the seven days.
 */
function LeadTimeCard({
  title,
  detail,
  timing,
  target,
  judgedBy,
}: {
  title: string;
  detail: string;
  timing: DeliveryLeadTimeTiming;
  target: number;
  judgedBy: "longest" | "median";
}): ReactNode {
  const { total } = timing;
  const days = timing.days ?? [];
  const today = days.at(-1);
  const longest = judgedBy === "longest";
  const week = longest ? total.max_minutes : total.median_minutes;
  const met = week === null ? null : week < target;
  const todayValue =
    today === undefined ? null : longest ? today.max_minutes : today.median_minutes;
  return (
    <MetricCard detail={detail} end={<Verdict met={met} />} title={title}>
      <div className="grid grid-cols-2 gap-2">
        <SpreadFigure label="Today" noun="pull requests" spread={today} />
        <SpreadFigure label="Last 7 days" noun="pull requests" spread={total} />
      </div>
      <SpreadBars
        days={days}
        label={`${title}, median and p90 each day`}
        noun="pull requests"
        target={target}
      />
      <Text data-slot="pipeline-judged" render={<p />} size="caption" tone="muted">
        {longest ? "Longest" : "Median"} today {minutesText(todayValue)}, 7 days {minutesText(week)}
      </Text>
      <Text render={<p />} size="caption" tone="muted">
        {longest
          ? `Target under ${minutesText(target)} for every change, the dashed line`
          : `Target median under ${minutesText(target)}, the dashed line`}
      </Text>
    </MetricCard>
  );
}

/** A titled section with a line saying what it holds, and its table, or with none one muted line
 *  that says so (ES5). */
function JobSection({
  title,
  note,
  empty,
  children,
}: {
  title: string;
  note: string;
  empty: string;
  /** The table, or null with no job. */
  children: ReactNode;
}): ReactNode {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <Heading id={id} size="group">
        {title}
      </Heading>
      <Text render={<p />} size="caption" tone="muted">
        {note}
      </Text>
      {children ?? (
        <Text render={<p />} tone="muted">
          {empty}
        </Text>
      )}
    </section>
  );
}

/** The PR checks' slowest jobs, by their seven-day median: today's and the seven days' median,
 *  p90 and results, the success, and each day's median and p90. */
function SlowestJobs({
  jobs,
}: {
  jobs: DeliveryPipelineResponse["pr_checks"]["slowest_jobs"];
}): ReactNode {
  const rows = jobs ?? [];
  return (
    <JobSection
      empty="No job has 50 timed results yet."
      note="Ranked by their 7-day median; a job needs 50 timed results in the 7 days to be ranked."
      title="PR CI: slowest jobs"
    >
      {rows.length === 0 ? null : (
        <Table aria-label="Slowest jobs" className="min-w-[56rem]">
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead numeric>Today median</TableHead>
              <TableHead numeric>Today p90</TableHead>
              <TableHead numeric>Today</TableHead>
              <TableHead numeric>7-day median</TableHead>
              <TableHead numeric>7-day p90</TableHead>
              <TableHead numeric>7 days</TableHead>
              <TableHead numeric>Success</TableHead>
              <TableHead className="w-40">Trend</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((job) => {
              const today = (job.days ?? []).at(-1);
              return (
                <TableRow key={job.name}>
                  <TableCell>{job.name}</TableCell>
                  <TableCell numeric>{minutesText(today?.median_minutes ?? null)}</TableCell>
                  <TableCell numeric>{minutesText(today?.p90_minutes ?? null)}</TableCell>
                  <TableCell numeric>
                    <Text tone="muted">{today?.n ?? 0}</Text>
                  </TableCell>
                  <TableCell numeric>{minutesText(job.total.median_minutes)}</TableCell>
                  <TableCell numeric>{minutesText(job.total.p90_minutes)}</TableCell>
                  <TableCell numeric>
                    <Text tone="muted">{job.total.n}</Text>
                  </TableCell>
                  <TableCell numeric>{percentText(job.total.success_rate)}</TableCell>
                  <TableCell className="w-40">
                    <BarSeries
                      floor={1}
                      label={`${job.name}, median and p90 each day`}
                      points={spreadPoints(job.days, "results")}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </JobSection>
  );
}

/** The PR checks' jobs that failed in the last 24 hours, most failures first: how often, of how
 *  many results, and how long ago the last one failed, which links to its run. */
function FailingJobs({
  jobs,
  now,
}: {
  jobs: DeliveryPipelineResponse["pr_checks"]["failing_jobs"];
  now: Date;
}): ReactNode {
  const rows = jobs ?? [];
  return (
    <JobSection
      empty="No job failed in the last 24 hours."
      note="Every failed job but the roll-up job the settings name, most failures first; a failure is often the pull request's own change."
      title="PR CI: jobs that failed in the last 24 hours"
    >
      {rows.length === 0 ? null : (
        <Table aria-label="Failing jobs" className="min-w-[36rem]">
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead numeric>Failures</TableHead>
              <TableHead numeric>Of runs</TableHead>
              <TableHead numeric>Failure share</TableHead>
              <TableHead>Last failure</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((job) => (
              <TableRow key={job.name}>
                <TableCell>{job.name}</TableCell>
                <TableCell numeric>
                  <Text tone="danger">{job.failures}</Text>
                </TableCell>
                <TableCell numeric>
                  <Text tone="muted">{job.results}</Text>
                </TableCell>
                <TableCell numeric>
                  {percentText(job.results === 0 ? null : job.failures / job.results)}
                </TableCell>
                <TableCell>
                  <ExternalLink
                    className="underline-offset-4 hover:underline"
                    href={job.last_run_url}
                  >
                    <Time now={now} value={new Date(job.last_failed_at)} />
                  </ExternalLink>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </JobSection>
  );
}

/** The seven UTC days the page holds and when Dispatch answered, as upstream's header named
 *  them. */
export function PipelineDays({
  days,
  answeredAt,
  end,
}: {
  days: readonly string[];
  answeredAt: number;
  /** What follows on the line, such as the sources' freshness. */
  end?: ReactNode;
}): ReactNode {
  const first = days[0];
  const last = days.at(-1);
  const span =
    first === undefined || last === undefined
      ? "Last 7 days (UTC)"
      : `Last 7 days, ${dayText(first)} – ${dayText(last)} (UTC)`;
  return (
    <DaysLine end={end} slot="pipeline-days">
      {answeredAt > 0 ? `${span} · Answered ${ANSWERED.format(answeredAt)}` : span}
    </DaysLine>
  );
}

/** The week's six cards in upstream's order, what they count, and the PR checks' slowest and
 *  failing jobs. A stage the settings do not name has no card. */
export function PipelineBody({ data }: { data: DeliveryPipelineResponse }): ReactNode {
  const now = new Date(data.computed_at);
  const { targets, pr_checks: checks } = data;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-gutter py-6 *:shrink-0">
      <div className="flex flex-col gap-3">
        <MetricGrid className="*:auto-rows-fr" label="Pipeline measures">
          <RunCard
            detail="PR checks on a pull request, from the run's start to its last job"
            timing={checks.run}
            title="PR CI"
          />
          {data.staging_e2e === null ? null : (
            <RunCard
              detail={data.staging_e2e.job}
              timing={data.staging_e2e}
              title="Staging end-to-end gate"
            />
          )}
          {data.staging_apply === null ? null : (
            <RunCard
              detail={data.staging_apply.job}
              timing={data.staging_apply}
              title="Deploy to staging"
            />
          )}
          <RunCard
            detail={data.production_apply.job}
            timing={data.production_apply}
            title="Deploy to production"
          />
          <LeadTimeCard
            detail="Lead time, pull requests by the day they merged"
            judgedBy="longest"
            target={targets.merge_to_production_minutes}
            timing={data.merge_to_production}
            title="Merge to production"
          />
          <LeadTimeCard
            detail="Opened to merged, every merged pull request, by the day it merged"
            judgedBy="median"
            target={targets.opened_to_merge_median_minutes}
            timing={data.opened_to_merge}
            title="PR open to merge"
          />
        </MetricGrid>
        <Text
          className="flex flex-wrap items-center gap-x-3 gap-y-1"
          data-slot="pipeline-key"
          render={<p />}
          size="caption"
          tone="muted"
        >
          <KeyTone swatch="bg-track">Faint: the p90, behind each median</KeyTone>
          <span>Each card's last bar is today, so far</span>
        </Text>
        <Collapsible className="flex flex-col gap-2">
          <CollapsibleTrigger
            render={<Button className="group/fold self-start" size="sm" variant="link" />}
          >
            <FoldMark />
            Definitions
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Text
              className="max-w-180"
              data-slot="pipeline-note"
              render={<p />}
              size="caption"
              tone="muted"
            >
              Each day holds the runs that started on it. The timeline's window and filters do not
              apply here. Times are wall clock. Success is the share of runs that passed, of those
              that passed or failed; cancelled runs and jobs are counted beside it, not in it.
            </Text>
          </CollapsibleContent>
        </Collapsible>
      </div>
      <SlowestJobs jobs={checks.slowest_jobs} />
      <FailingJobs jobs={checks.failing_jobs} now={now} />
    </div>
  );
}

/** Pipeline before Dispatch has the delivery settings, which name the workflows it reads: a link
 *  to Delivery, which holds the form that sets them. */
function PipelineSetUp(): ReactNode {
  return (
    <EmptyState
      action={
        <Button render={<PageLink page={routes.delivery.delivery} />} size="sm" variant="outline">
          Set up the delivery timeline
        </Button>
      }
      description="The Pipeline page reads the delivery timeline's deploy repository and workflows."
      icon={<RocketIcon />}
      title="Delivery is not set up"
    />
  );
}

/** `/pipeline`: the seven days to now, or to the day `?at=` pins, as cards and job tables. */
export function PipelinePage(): ReactNode {
  useDocumentTitle("Pipeline · Dispatch");
  const { at } = usePageSearch(routes.delivery.pipeline);
  const read = usePipeline(at);
  const answeredAt = usePipelineAnsweredAt(at);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <DeliveryHeader current="pipeline" />
      <DeliveryRead noun="the pipeline" read={read} setUp={<PipelineSetUp />}>
        {(data) => (
          <>
            <PipelineDays
              answeredAt={answeredAt}
              days={data.days ?? []}
              end={<SourceFreshness freshness={data.freshness} readAtMs={answeredAt} />}
            />
            <PipelineBody data={data} />
          </>
        )}
      </DeliveryRead>
    </section>
  );
}
