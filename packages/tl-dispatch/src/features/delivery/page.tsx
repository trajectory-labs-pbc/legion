import { ListRow } from "@legion/ui/blocks/list-row";
import { MetricCard, MetricGrid } from "@legion/ui/blocks/metric-grid";
import { SettingsSection } from "@legion/ui/blocks/settings-section";
import { Button } from "@legion/ui/components/button";
import { Heading } from "@legion/ui/components/heading";
import { StateGlyph, type StateShape } from "@legion/ui/components/state-glyph";
import { Text } from "@legion/ui/components/text";
import { Time } from "@legion/ui/components/time";
import { textBoxClass } from "@legion/ui/lib/typography";
import { cn } from "@legion/ui/lib/utils";
import { PanelRightOpenIcon } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import {
  type DeliveryPR,
  type DeliveryRun,
  type DeliveryTimelineWithMeasures,
  dayWindow,
  deliveryDays,
  type RunOutcome,
  runOutcome,
  runsFailedFirst,
  useDeliveryTimeline,
} from "@/data/delivery";
import {
  agentOptions,
  type DeliveryDisplay,
  deliveryDisplay,
  laneMerges,
  type MergeColour,
  mergeColours,
  mergeLanes,
  mergesByDay,
  mergeValue,
  valueNames,
} from "@/data/delivery-display";
import {
  type DeliveryFilters,
  deliveryFacetFields,
  deliveryFilters,
  facetPicked,
} from "@/data/delivery-filters";
import { DEFAULT_SORT, type DeliverySort, deliveryRows, sortedRows } from "@/data/delivery-list";
import { useAddress } from "@/navigation/hooks";
import { DeliverySettingsForm } from "@/parts/delivery-settings";
import { useRecordList } from "@/parts/record-list";
import { PullRequestLink, PullRequestRef } from "@/parts/refs";
import { SourceFreshness } from "@/parts/source-freshness";
import { useDocumentTitle } from "@/upstream/shell";
import { Definitions, failureRateBreakdown, finePercentText, UnownedP0 } from "./definitions";
import { type DeliveryDetail, DeliveryDetailSheet } from "./details";
import {
  colourRank,
  DisplayMenu,
  fillOf,
  MERGE_COLOURS,
  MergeDot,
  MergeKey,
  swatchOf,
} from "./display";
import { DeliveryFilterChips, DeliveryFilterControls, useDeliveryAddress } from "./filters";
import { DeliveryList } from "./list";
import {
  ChartSlot,
  countPoints,
  DayBars,
  DeliveryHeader,
  DeliveryRead,
  dayPoints,
  ExternalLink,
  Figure,
  isNotSetUp,
  LEAST_BAR,
  minutesText,
  percentText,
  Verdict,
} from "./measures";
import { SessionGroupsSheet } from "./session-groups";
import { DeliveryTimeline, type MergeMark } from "./timeline";
import { useSetWindow, useWindowControl, WindowDays } from "./window";

export { PipelinePage } from "./pipeline";

/** The series' colours, in the order the busiest repositories take them. */
/** A verdict in words, for a figure that is not the card's own: "met" or "missed". */
const metText = (met: boolean) => (met ? "met" : "missed");

/** The six measures of the window, each judged on its target, as upstream's KPI cards; every other
 *  definition is folded under them. Four have no day series, and keep an empty chart slot so each
 *  row's cards line up. */
function Measures({ data }: { data: DeliveryTimelineWithMeasures }): ReactNode {
  const { measures, status, targets } = data.measures;
  const perDeploy = measures.change_failure_rate.per_deploy;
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
        {/* The bars are on their own largest day; the target is the card's words, and each day's
            text says whether it met it, as upstream's bar colour did. */}
        <DayBars
          floor={1}
          label="Deploys each day"
          least={LEAST_BAR}
          points={countPoints(
            daily,
            (day) => day.deploys,
            (n) =>
              `${n === 1 ? "1 deploy" : `${n} deploys`}, target ${targets.deploys_per_day} ${n >= targets.deploys_per_day ? "met" : "missed"}`
          )}
        />
      </MetricCard>
      <MetricCard
        detail={`Target ${percentText(targets.deploy_run_success_rate)}`}
        end={<Verdict met={status.deploy_run_success} />}
        title="Run success"
      >
        <Figure
          secondary={`${measures.deploy_run_success.reached_production} of ${measures.deploy_run_success.concluded} runs; ${measures.deploy_run_success.cancelled} cancelled, not counted`}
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
        detail={`Target under ${minutesText(targets.merge_to_production_minutes)} for every change`}
        end={<Verdict met={status.merge_to_production} />}
        title="Merge to production"
      >
        <Figure
          secondary={`p90 ${minutesText(measures.lead_time.merge_to_production.p90_minutes)}, max ${minutesText(measures.lead_time.merge_to_production.max_minutes)}`}
          unit="median"
          value={minutesText(measures.lead_time.merge_to_production.median_minutes)}
        />
        <Text render={<p />} size="caption" tone="muted">
          Pull requests merged in the window and deployed
        </Text>
        <ChartSlot>
          {status.merge_to_production_median === null ? null : (
            <Text render={<p />} size="caption" tone="muted">
              Median target {metText(status.merge_to_production_median)}
            </Text>
          )}
        </ChartSlot>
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
        <Text render={<p />} size="caption" tone="muted">
          Every pull request merged in the window
        </Text>
        <ChartSlot />
      </MetricCard>
      <MetricCard
        detail={`Target under ${percentText(targets.change_failure_rate)}`}
        end={<Verdict met={status.change_failure_rate} />}
        title="Change failure rate"
      >
        <Figure
          secondary={`${perDeploy.confirmed} of ${perDeploy.total} deploys, confirmed`}
          value={finePercentText(perDeploy.rate)}
        />
        {data.measures.flags_source === "none" ? (
          <Text render={<p />} size="caption" tone="muted">
            Flags arrive with flag confirmation
          </Text>
        ) : (
          <Text render={<p />} size="caption" tone="muted">
            Up to {finePercentText(perDeploy.upper_bound_rate)} if every pending flag is confirmed
            {status.change_failure_rate_upper_bound === null
              ? ""
              : `, target ${metText(status.change_failure_rate_upper_bound)}`}
            . {failureRateBreakdown(perDeploy.confirmed, perDeploy.confirmed_or_pending)}.
          </Text>
        )}
        <ChartSlot />
      </MetricCard>
      <MetricCard
        detail={`Target ${targets.unowned_p0}`}
        end={<Verdict met={status.unowned_p0} />}
        title="P0 issues with no owner"
      >
        <Figure value={String((data.measures.unowned_p0 ?? []).length)} />
        <UnownedP0 measures={data.measures} />
        <ChartSlot />
      </MetricCard>
    </MetricGrid>
  );
}

/** A row's button that opens its detail at the right edge, beside the row's own link. */
function DetailButton({ label, onClick }: { label: string; onClick: () => void }): ReactNode {
  return (
    <Button aria-label={label} onClick={onClick} size="icon-sm" variant="ghost">
      <PanelRightOpenIcon aria-hidden />
    </Button>
  );
}

/** A run's and a merge's ids in the page's record list, which walks the runs, then the merges. */
const runRecord = (id: number) => `run:${id}`;
const prRecord = (id: string) => `pr:${id}`;

/** A merged pull request as one row: the colour of its value for the display's facet, its number
 *  and title, then its repository, whether it reached production, and when it merged. Below
 *  768 px the end keeps one part, the time, else the state, so the title keeps its room. The row
 *  opens the pull request, and its button the detail. */
function MergeRow({
  pr,
  colour,
  now,
  highlighted,
  onHighlight,
  onDetail,
}: {
  pr: DeliveryPR;
  colour: MergeColour;
  now: Date;
  /** The keys' highlight is on it. */
  highlighted: boolean;
  onHighlight: (record: string) => void;
  onDetail: (detail: DeliveryDetail) => void;
}): ReactNode {
  const deployed = pr.deployed_status.replace("_", " ");
  return (
    <ListRow
      end={
        <span className="flex items-center gap-2">
          <Text className="hidden md:inline" size="caption" tone="muted">
            {pr.repo}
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
      data-record-id={prRecord(pr.id)}
      highlighted={highlighted}
      leading={<MergeDot colour={colour} />}
      onPointerMove={() => onHighlight(prRecord(pr.id))}
      render={<PullRequestLink url={pr.url} />}
      trailing={
        <DetailButton
          label={`Details of #${pr.number}`}
          onClick={() => onDetail({ kind: "pr", id: pr.id })}
        />
      }
      // Plain: the row is the link. No glyph: every row here is a pull request, and the dot is
      // the row's one mark.
      title={
        <PullRequestRef glyph={false} number={pr.number} plain title={pr.title} url={pr.url} />
      }
    />
  );
}

/** Each outcome's state glyph and its name, as the app's other states draw (SU2). */
const RUN_GLYPHS: Record<RunOutcome, { shape: StateShape; label: string }> = {
  failed: { shape: { kind: "cross" }, label: "Failed" },
  deployed: { shape: { kind: "check" }, label: "Deployed" },
  running: { shape: { kind: "pie", level: 2 }, label: "Running" },
  stopped: { shape: { kind: "empty" }, label: "Stopped" },
};

/** What a run did, as its row says it after its number. */
function runText(run: DeliveryRun, outcome: RunOutcome): string {
  if (outcome === "failed") return `failed at ${run.root_failing_job?.name ?? "production"}`;
  if (outcome === "deployed") {
    const shipped = (run.prs ?? []).length;
    return `shipped ${shipped} pull ${shipped === 1 ? "request" : "requests"}`;
  }
  return outcome === "running" ? "running" : (run.conclusion ?? "stopped");
}

/** A deploy run as one row: its outcome's glyph, its number and what it did, then its commit and
 *  when it started. Below 768 px the end keeps the time. The row opens the run. */
function RunRow({
  run,
  now,
  highlighted,
  onHighlight,
  onDetail,
}: {
  run: DeliveryRun;
  now: Date;
  /** The keys' highlight is on it. */
  highlighted: boolean;
  onHighlight: (record: string) => void;
  onDetail: (detail: DeliveryDetail) => void;
}): ReactNode {
  const outcome = runOutcome(run);
  return (
    <ListRow
      end={
        <span className="flex items-center gap-2">
          <Text className="hidden font-mono md:inline" size="caption" tone="muted">
            {run.head_sha.slice(0, 7)}
          </Text>
          <Time now={now} value={new Date(run.started_at)} />
        </span>
      }
      data-record-id={runRecord(run.id)}
      highlighted={highlighted}
      leading={<StateGlyph {...RUN_GLYPHS[outcome]} />}
      onPointerMove={() => onHighlight(runRecord(run.id))}
      render={<ExternalLink href={run.url} />}
      trailing={
        <DetailButton
          label={`Details of run #${run.id}`}
          onClick={() => onDetail({ kind: "run", id: run.id })}
        />
      }
      title={
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0 tabular-nums">Run #{run.id}</span>
          <Text className="truncate" tone="muted">
            {runText(run, outcome)}
          </Text>
        </span>
      }
    />
  );
}

const NO_DISPLAY = deliveryDisplay("");
const NO_FILTERS = deliveryFilters("");

/** With swimlanes on, the timeline's lane for each value, in its colour, with its merges a day. */
/** A day's merges as the timeline marks them, each in its value's colour, the colours in the
 *  key's order and each colour's merges in merge order. */
function marksOf(
  merged: readonly DeliveryPR[],
  display: DeliveryDisplay,
  colourOf: (value: string) => MergeColour
): MergeMark[] {
  const colours = merged.map((pr) => ({ pr, colour: colourOf(mergeValue(pr, display)) }));
  return colours
    .map((entry, at) => ({ ...entry, at }))
    .sort((a, b) => colourRank(a.colour) - colourRank(b.colour) || a.at - b.at)
    .map(({ pr, colour }) => ({ id: pr.id, fill: fillOf(colour) }));
}

function timelineLanes(
  data: DeliveryTimelineWithMeasures,
  days: readonly { day: string }[],
  display: DeliveryDisplay,
  filters: DeliveryFilters,
  colourOf: (value: string) => MergeColour
) {
  if (!display.lanes) return undefined;
  const prs = data.prs ?? [];
  const lanes = mergeLanes(data, prs, display, filters);
  const merged = laneMerges(days, prs, display, lanes);
  return lanes.map((lane) => ({
    key: lane.key,
    label: lane.label,
    // Other's key is no value, so it takes the colour the values left out share.
    swatch: swatchOf(colourOf(lane.key)),
    marks: (merged.get(lane.key) ?? []).map((day) => marksOf(day, display, colourOf)),
  }));
}

/** The window's measures, its days of deploys and merges, its runs, failed first, and its merges,
 *  newest first, each as the filters leave them (`filtered`, when any is set). The days show only
 *  when the window has a merge or a run to draw, and a click on one narrows the window to it. The
 *  merges take the colours of their values for the display's facet, under a key, and with
 *  swimlanes the days split the merges into one lane a value. */
export function DeliveryBody({
  data,
  filtered = false,
  display = NO_DISPLAY,
  filters = NO_FILTERS,
}: {
  data: DeliveryTimelineWithMeasures;
  filtered?: boolean;
  display?: DeliveryDisplay;
  filters?: DeliveryFilters;
}): ReactNode {
  const [now] = useState(() => new Date());
  const setWindow = useSetWindow();
  const runs = runsFailedFirst(data);
  const prs = data.prs ?? [];
  const merges = [...prs].sort((a, b) => (b.merged_at ?? "").localeCompare(a.merged_at ?? ""));
  const colourOf = mergeColours(data, display, MERGE_COLOURS);
  const names = valueNames(data, prs, display);
  const values = [...new Set(prs.map((pr) => mergeValue(pr, display)))];
  const days = deliveryDays(data);
  const [detail, setDetail] = useState<DeliveryDetail | null>(null);
  const list = display.mode === "list";
  // The list's sort is the page's, so the keys walk the rows in the order the list draws them.
  const [sort, setSort] = useState<DeliverySort>(DEFAULT_SORT);
  const listRows = list ? sortedRows(deliveryRows(data), sort) : [];
  // The keys walk the runs, then the merges, in the order drawn, and Enter opens one's details.
  const records = new Map<string, DeliveryDetail>([
    ...runs.map((run) => [runRecord(run.id), { kind: "run", id: run.id }] as const),
    ...(list ? listRows.map((row) => row.pr) : merges).map(
      (pr) => [prRecord(pr.id), { kind: "pr", id: pr.id }] as const
    ),
  ]);
  const { highlighted, highlight } = useRecordList({
    ids: [...records.keys()],
    peeked: undefined,
    onOpen: (record) => setDetail(records.get(record) ?? null),
    onPeek: () => undefined,
    // The details open from Enter; no row has a page of its own to open.
    hasPage: () => false,
  });
  const timeline = !list && (prs.length > 0 || (data.runs ?? []).length > 0);
  // The key of the merges' colours, with the timeline while it shows, else over the rows.
  const mergeKey = (
    <MergeKey
      entries={values.map((value) => ({
        key: value,
        label: names.get(value) ?? value,
        colour: colourOf(value),
      }))}
    />
  );
  const empty = filtered
    ? "No merge of this window matches the filters."
    : "Nothing merged in this window.";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-gutter py-6 *:shrink-0">
      <div className="flex flex-col gap-3">
        <Measures data={data} />
        <Definitions measures={data.measures} />
      </div>
      {timeline ? (
        <section aria-labelledby="delivery-timeline" className="flex flex-col gap-3">
          <Heading id="delivery-timeline" size="group">
            Deploys and merges
          </Heading>
          <DeliveryTimeline
            days={days}
            lanes={timelineLanes(data, days, display, filters, colourOf)}
            mergeKey={mergeKey}
            merges={mergesByDay(days, prs).map((day) => marksOf(day, display, colourOf))}
            onDay={(day) => {
              const choice = dayWindow(day);
              if (choice !== null) setWindow(choice);
            }}
            target={data.measures.targets.deploys_per_day}
          />
        </section>
      ) : null}
      <section aria-labelledby="delivery-runs" className="flex flex-col gap-3">
        <Heading id="delivery-runs" size="group">
          Runs
        </Heading>
        {runs.length === 0 ? (
          <Text render={<p />} tone="muted">
            No deploy ran in this window.
          </Text>
        ) : (
          <div className="-mx-gutter">
            {runs.map((run) => (
              <RunRow
                highlighted={highlighted === runRecord(run.id)}
                key={run.id}
                now={now}
                onDetail={setDetail}
                onHighlight={highlight}
                run={run}
              />
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="delivery-merges" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <Heading id="delivery-merges" size="group">
            Merges
          </Heading>
          <Text size="caption" tone="muted">
            {prs.length === 1 ? "1 pull request" : `${prs.length} pull requests`} in the filters and
            window
          </Text>
        </div>
        {merges.length === 0 ? (
          <Text render={<p />} tone="muted">
            {empty}
          </Text>
        ) : (
          <>
            {timeline ? null : mergeKey}
            {list ? (
              <DeliveryList
                colourKey={(row) => mergeValue(row.pr, display)}
                colourOf={colourOf}
                empty={empty}
                highlighted={highlighted}
                onDetail={setDetail}
                onHighlight={highlight}
                onSort={setSort}
                recordOf={(row) => prRecord(row.pr.id)}
                rows={listRows}
                sort={sort}
              />
            ) : (
              <div className="-mx-gutter">
                {merges.map((pr) => (
                  <MergeRow
                    colour={colourOf(mergeValue(pr, display))}
                    highlighted={highlighted === prRecord(pr.id)}
                    key={pr.id}
                    now={now}
                    onDetail={setDetail}
                    onHighlight={highlight}
                    pr={pr}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
      <DeliveryDetailSheet data={data} detail={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

/** Delivery before Dispatch has its settings: the settings form, empty, in the timeline's place.
 *  A save brings the timeline, as Dispatch answers the page's live read once they exist. */
function DeliverySetUp(): ReactNode {
  return (
    <div className={cn(textBoxClass, "min-h-0 flex-1 overflow-y-auto px-gutter py-6")}>
      <SettingsSection
        description="Once set, this page shows the merged pull requests of the authors you name, the production deploys that shipped them, and the pipeline failures in between."
        id="delivery-set-up"
        title="Set up the delivery timeline"
      >
        <DeliverySettingsForm initial={null} />
      </SettingsSection>
    </div>
  );
}

/** No facet counts: the Filter menu's fields before the timeline is answered, which list only
 *  the values the address picks. */
const NO_FACETS = {
  components: null,
  facet_counts: null,
  issue_titles: null,
  session_groups: null,
};

/** `/delivery`: the window's measures on their targets, the timeline of its merges and deploys,
 *  and its runs and merges as rows. `window`, or `from` and `to`, name the window as upstream reads
 *  and writes them, and the header's control sets it. The header's search box and Filter menu
 *  narrow every part to the pull requests that match, as upstream's facets do (`q` and each
 *  facet's key, once for each value), and each picked facet is a chip under the header. Until
 *  Delivery is set up, the page holds the settings form and no window or filter. */
export function DeliveryPage(): ReactNode {
  useDocumentTitle("Delivery · Dispatch");
  const { search } = useAddress();
  const { read, answeredAt } = useDeliveryTimeline(search);
  const { window, malformed, setWindow, filters, setFilters, display, setDisplay } =
    useDeliveryAddress();
  // A window the address cannot name is the 28 days, and its parameters leave the address.
  useEffect(() => {
    if (malformed) setWindow(window);
  }, [malformed, setWindow, window]);
  const fields = deliveryFacetFields(read.state === "ready" ? read.data : NO_FACETS, filters);
  const { control, range } = useWindowControl();
  const notSetUp = isNotSetUp(read);
  const [editingGroups, setEditingGroups] = useState(false);
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <DeliveryHeader
        current="delivery"
        end={
          notSetUp ? null : (
            <>
              <DeliveryFilterControls
                fields={fields}
                filters={filters}
                onChange={setFilters}
                onEditGroups={read.state === "ready" ? () => setEditingGroups(true) : undefined}
              />
              <DisplayMenu
                agents={agentOptions(
                  read.state === "ready" ? read.data : undefined,
                  display.agents
                )}
                display={display}
                onChange={setDisplay}
              />
              {control}
            </>
          )
        }
      />
      {notSetUp ? null : range}
      {notSetUp ? null : (
        <DeliveryFilterChips fields={fields} filters={filters} onChange={setFilters} />
      )}
      {read.state === "ready" ? (
        <SessionGroupsSheet
          counts={read.data.session_pr_counts ?? {}}
          groups={read.data.session_groups ?? []}
          onOpenChange={setEditingGroups}
          open={editingGroups}
          titles={read.data.session_titles ?? {}}
        />
      ) : null}
      <DeliveryRead noun="the delivery timeline" read={read} setUp={<DeliverySetUp />}>
        {(data) => (
          <>
            <WindowDays answeredAt={answeredAt} window={data.window} />
            <DeliveryBody
              data={data}
              display={display}
              filtered={facetPicked(filters) || filters.search.trim() !== ""}
              filters={filters}
            />
            <SourceFreshness freshness={data.freshness} readAtMs={answeredAt} />
          </>
        )}
      </DeliveryRead>
    </section>
  );
}
