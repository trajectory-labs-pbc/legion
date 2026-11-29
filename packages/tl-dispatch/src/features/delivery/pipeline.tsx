import { ListRow } from "@legion/ui/blocks/list-row";
import { MetricCard, MetricGrid } from "@legion/ui/blocks/metric-grid";
import { EmptyState } from "@legion/ui/blocks/states";
import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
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
  DayBars,
  DeliveryHeader,
  DeliveryRead,
  dayPoints,
  ExternalLink,
  Figure,
  minutesText,
  PALE_TODAY,
  percentText,
} from "./measures";

/** A lead time's card: the median of the week on its target, a bar for each day's median. */
function LeadTimeCard({
  title,
  timing,
  target,
}: {
  title: string;
  timing: DeliveryLeadTimeTiming;
  target: number;
}): ReactNode {
  const median = timing.total.median_minutes;
  return (
    <MetricCard detail={`Target ${minutesText(target)}`} title={title}>
      <Figure
        secondary={`${timing.total.n} pull requests, p90 ${minutesText(timing.total.p90_minutes)}`}
        unit="median"
        value={minutesText(median)}
      />
      <DayBars
        floor={target}
        label={`${title}, median each day`}
        points={dayPoints(timing.days, (day) => day.median_minutes, minutesText, {
          higher: false,
          target,
        })}
        target={target}
      />
    </MetricCard>
  );
}

/** A workflow's or a job's card: its median duration, how many runs passed, a bar a day. With no
 *  run its line says so, not a share of nothing. */
function TimingCard({ title, timing }: { title: string; timing: DeliveryTiming }): ReactNode {
  const { total } = timing;
  return (
    <MetricCard
      detail={
        total.n === 0 ? "No runs" : `${percentText(total.success_rate)} of ${total.n} runs passed`
      }
      title={title}
    >
      <Figure
        secondary={`p90 ${minutesText(total.p90_minutes)}`}
        unit="median"
        value={minutesText(total.median_minutes)}
      />
      <DayBars
        floor={total.p90_minutes ?? 1}
        label={`${title}, median each day`}
        points={dayPoints(timing.days, (day) => day.median_minutes, minutesText, { higher: false })}
      />
    </MetricCard>
  );
}

/** A titled list of rows; with none, one muted line that says so (ES5). */
function RowSection({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: ReactNode[];
}): ReactNode {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <Heading id={id} size="group">
        {title}
      </Heading>
      {children.length === 0 ? (
        <Text render={<p />} tone="muted">
          {empty}
        </Text>
      ) : (
        // The rows reach the column's edges, so their text lines up with the heading.
        <div className="-mx-gutter">{children}</div>
      )}
    </section>
  );
}

/** The week's lead times, its workflows' durations, and its failing and slowest jobs. */
export function PipelineBody({ data }: { data: DeliveryPipelineResponse }): ReactNode {
  const now = new Date(data.computed_at);
  const { targets } = data;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-gutter py-6">
      <div className="flex flex-col gap-3">
        <MetricGrid label="Pipeline measures">
          <LeadTimeCard
            target={targets.opened_to_merge_median_minutes}
            timing={data.opened_to_merge}
            title="Opened to merge"
          />
          <LeadTimeCard
            target={targets.merge_to_production_minutes}
            timing={data.merge_to_production}
            title="Merge to production"
          />
          <TimingCard timing={data.pr_checks.run} title="PR checks" />
          <TimingCard timing={data.production_apply} title="Production apply" />
          {data.staging_apply === null ? null : (
            <TimingCard timing={data.staging_apply} title="Staging apply" />
          )}
          {data.staging_e2e === null ? null : (
            <TimingCard timing={data.staging_e2e} title="Staging end-to-end" />
          )}
        </MetricGrid>
        <Text data-slot="pipeline-key" render={<p />} size="caption" tone="muted">
          {PALE_TODAY}
        </Text>
      </div>
      <RowSection empty="No job failed in these seven days." title="Failing jobs">
        {(data.pr_checks.failing_jobs ?? []).map((job) => (
          <ListRow
            end={<Time now={now} value={new Date(job.last_failed_at)} />}
            key={job.name}
            render={<ExternalLink href={job.last_run_url} />}
            title={
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="truncate">{job.name}</span>
                <Text className="shrink-0 tabular-nums" tone="muted">
                  {job.failures} of {job.results} failed
                </Text>
              </span>
            }
          />
        ))}
      </RowSection>
      <RowSection empty="No job ran in these seven days." title="Slowest jobs">
        {(data.pr_checks.slowest_jobs ?? []).map((job) => (
          <ListRow
            end={
              <Text className="tabular-nums" size="caption" tone="muted">
                {minutesText(job.total.median_minutes)} median · {job.total.n} runs
              </Text>
            }
            key={job.name}
            title={job.name}
          />
        ))}
      </RowSection>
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

/** `/pipeline`: the seven days to now, or to the day `?at=` pins, as cards and job rows. */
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
            <PipelineBody data={data} />
            <SourceFreshness freshness={data.freshness} readAtMs={answeredAt} />
          </>
        )}
      </DeliveryRead>
    </section>
  );
}
