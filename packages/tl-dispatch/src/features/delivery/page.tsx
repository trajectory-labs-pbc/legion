import { ListRow } from "@legion/ui/blocks/list-row";
import { MetricCard, MetricGrid } from "@legion/ui/blocks/metric-grid";
import { Heading } from "@legion/ui/components/heading";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { cn } from "@legion/ui/lib/utils";
import { type ReactNode, useState } from "react";

import {
  type DeliveryPR,
  type DeliveryTimelineWithMeasures,
  mergeRepo,
  reposByCount,
  timelineProps,
  useDeliveryTimeline,
} from "@/data/delivery";
import { useAddress, usePageNavigate } from "@/navigation/hooks";
import { safeExternalHref } from "@/navigation/references";
import { routes } from "@/navigation/routes";
import { type ChartToken, useChartColors } from "@/parts/chart";
import { PullRequestLink, PullRequestRef } from "@/parts/refs";
import { useDocumentTitle } from "@/upstream/shell";
import { DeliveryTimeline, type TimelineSelection } from "@/upstream/widgets/delivery-timeline";
import {
  ChartSlot,
  DayBars,
  DeliveryHeader,
  DeliveryRead,
  dayPoints,
  Figure,
  minutesText,
  percentText,
  Verdict,
} from "./measures";

export { PipelinePage } from "./pipeline";

/** The series' tokens, in the order the busiest repositories take them. */
const SERIES = {
  "1": "--chart-1",
  "2": "--chart-2",
  "3": "--chart-3",
  "4": "--chart-4",
  "5": "--chart-5",
} as const satisfies Record<string, ChartToken>;
const SERIES_NAMES = ["1", "2", "3", "4", "5"] as const;
/** The same tokens as classes, for the dots drawn in the page's own markup. */
const SERIES_DOTS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

/** The six measures of the window, each judged on its target. Four have no day series, and keep
 *  an empty chart slot so each row's cards line up. */
function Measures({ data }: { data: DeliveryTimelineWithMeasures }): ReactNode {
  const { measures, status, targets } = data.measures;
  const daily = measures.daily;
  return (
    <MetricGrid label="Delivery measures">
      <MetricCard
        detail={`Target ${targets.deploys_per_day} a day`}
        end={<Verdict met={status.deploys_per_day} />}
        title="Deploys"
      >
        <Figure
          secondary={`${measures.deploy_frequency.successful_deploys} deploys`}
          unit="a day"
          value={measures.deploy_frequency.per_day.toFixed(1)}
        />
        <DayBars
          floor={Math.max(1, targets.deploys_per_day)}
          label="Deploys each day"
          points={dayPoints(daily, (day) => day.deploys, String, {
            higher: true,
            target: targets.deploys_per_day,
          })}
          target={targets.deploys_per_day}
        />
      </MetricCard>
      <MetricCard
        detail={`Target ${percentText(targets.deploy_run_success_rate)}`}
        end={<Verdict met={status.deploy_run_success} />}
        title="Run success"
      >
        <Figure
          secondary={`${measures.deploy_run_success.reached_production} of ${measures.deploy_run_success.concluded} runs`}
          value={percentText(measures.deploy_run_success.rate)}
        />
        <DayBars
          floor={100}
          label="Deploy runs that succeeded, each day"
          points={dayPoints(
            daily,
            (day) => (day.run_success_rate === null ? null : day.run_success_rate * 100),
            (v) => `${Math.round(v)}%`,
            { higher: true, target: targets.deploy_run_success_rate * 100 }
          )}
          target={targets.deploy_run_success_rate * 100}
        />
      </MetricCard>
      <MetricCard
        detail={`Target ${minutesText(targets.merge_to_production_minutes)}`}
        end={<Verdict met={status.merge_to_production_median} />}
        title="Merge to production"
      >
        <Figure
          secondary={`p90 ${minutesText(measures.lead_time.merge_to_production.p90_minutes)}`}
          unit="median"
          value={minutesText(measures.lead_time.merge_to_production.median_minutes)}
        />
        <ChartSlot />
      </MetricCard>
      <MetricCard
        detail={`Target ${minutesText(targets.opened_to_merge_median_minutes)}`}
        end={<Verdict met={status.opened_to_merge} />}
        title="Opened to merge"
      >
        <Figure
          secondary={`p90 ${minutesText(measures.lead_time.opened_to_merge.p90_minutes)}`}
          unit="median"
          value={minutesText(measures.lead_time.opened_to_merge.median_minutes)}
        />
        <ChartSlot />
      </MetricCard>
      <MetricCard
        detail={`Target under ${percentText(targets.change_failure_rate)}`}
        end={<Verdict met={status.change_failure_rate} />}
        title="Change failure rate"
      >
        <Figure
          secondary={`${measures.change_failure_rate.per_deploy.confirmed} of ${measures.change_failure_rate.per_deploy.total} deploys`}
          value={percentText(measures.change_failure_rate.per_deploy.rate)}
        />
        <ChartSlot />
      </MetricCard>
      <MetricCard title="Time to restore">
        <Figure unit="median" value={minutesText(measures.time_to_restore.median_minutes)} />
        <ChartSlot />
      </MetricCard>
    </MetricGrid>
  );
}

/** A merged pull request as one row: its repository's colour, its number and title, then its
 *  repository by name, whether it reached production, and when it merged. Below 768 px the end
 *  keeps one part, the time, else the state, so the title keeps its room. The row opens the pull
 *  request. */
function MergeRow({
  pr,
  repo,
  dot,
  now,
}: {
  pr: DeliveryPR;
  repo: string;
  dot: string;
  now: Date;
}): ReactNode {
  const deployed = pr.deployed_status.replace("_", " ");
  return (
    <ListRow
      end={
        <span className="flex items-center gap-2">
          <Text className="hidden md:inline" size="caption" tone="muted">
            {repo}
          </Text>
          <Text
            className={pr.merged_at === null ? undefined : "hidden md:inline"}
            size="caption"
            tone="muted"
          >
            {deployed}
          </Text>
          {pr.merged_at === null ? null : <Time now={now} value={new Date(pr.merged_at)} />}
        </span>
      }
      leading={<span aria-hidden className={cn("size-2 shrink-0 rounded-full", dot)} />}
      render={<PullRequestLink url={pr.url} />}
      // Plain: the row is the link. No glyph: every row here is a pull request, and the dot is
      // the row's one mark.
      title={
        <PullRequestRef glyph={false} number={pr.number} plain title={pr.title} url={pr.url} />
      }
    />
  );
}

/** The window's measures, its timeline, and its merges, newest first. The timeline shows only
 *  when the window has a merge or a run to draw. */
export function DeliveryBody({ data }: { data: DeliveryTimelineWithMeasures }): ReactNode {
  const navigate = usePageNavigate();
  const color = useChartColors(SERIES);
  const [now] = useState(() => new Date());
  const repos = reposByCount(data);
  const slot = (repo: string) => Math.max(0, repos.indexOf(repo)) % SERIES_NAMES.length;
  const colorScale = new Map(repos.map((repo) => [repo, color(SERIES_NAMES[slot(repo)] ?? "1")]));
  const props = timelineProps(data);
  const merges = [...props.prs].sort((a, b) =>
    (b.merged_at ?? "").localeCompare(a.merged_at ?? "")
  );
  const open = (selection: TimelineSelection) => {
    const url =
      selection.kind === "pr"
        ? props.prs.find((pr) => pr.id === selection.id)?.url
        : props.runs.find((run) => run.id === selection.id)?.url;
    const href = url === undefined ? null : safeExternalHref(url);
    if (href !== null) window.open(href, "_blank", "noreferrer");
  };
  return (
    // No part shrinks to fit the scrolling column: the timeline's chart would close to its labels.
    <div className="flex flex-col gap-6 overflow-y-auto px-gutter py-6 *:shrink-0">
      <Measures data={data} />
      {props.prs.length === 0 && props.runs.length === 0 ? null : (
        <section aria-labelledby="delivery-timeline" className="flex flex-col gap-3">
          <Heading id="delivery-timeline" size="group">
            Deploys and merges
          </Heading>
          <div className="flex h-120 min-w-0 flex-col rounded-lg border border-border bg-card">
            <DeliveryTimeline
              {...props}
              colorScale={colorScale}
              onBrush={(range) =>
                navigate(routes.delivery.delivery, { search: { from: range.start, to: range.end } })
              }
              onSelect={open}
            />
          </div>
        </section>
      )}
      <section aria-labelledby="delivery-merges" className="flex flex-col gap-3">
        <Heading id="delivery-merges" size="group">
          Merges
        </Heading>
        {merges.length === 0 ? (
          <Text render={<p />} tone="muted">
            Nothing merged in this window.
          </Text>
        ) : (
          <div className="-mx-gutter">
            {merges.map((pr) => (
              <MergeRow
                dot={SERIES_DOTS[slot(mergeRepo(pr))] ?? "bg-chart-1"}
                key={pr.id}
                now={now}
                pr={pr}
                repo={mergeRepo(pr)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** `/delivery`: the window's measures on their targets, the timeline of its merges and deploys,
 *  and the merges as rows. `window`, or `from` and `to`, name the window as upstream reads them. */
export function DeliveryPage(): ReactNode {
  useDocumentTitle("Delivery · Dispatch");
  const { search } = useAddress();
  const read = useDeliveryTimeline(search);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <DeliveryHeader current="delivery" />
      <DeliveryRead noun="the delivery timeline" read={read}>
        {(data) => <DeliveryBody data={data} />}
      </DeliveryRead>
    </section>
  );
}
