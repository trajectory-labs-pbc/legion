import { MetricFigure } from "@legion/ui/blocks/metric-grid";
import { Button } from "@legion/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@legion/ui/components/collapsible";
import { FoldMark } from "@legion/ui/components/fold-mark";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@legion/ui/components/table";
import { Text } from "@legion/ui/components/text";
import type { ReactNode } from "react";

import type { DeliveryTimelineWithMeasures } from "@/data/delivery";
import { IssueRef } from "@/parts/refs";
import { minutesText, percentText } from "./measures";

type Measures = DeliveryTimelineWithMeasures["measures"];

/** The P0 issues the P0 card names by key before it counts the rest. */
const UNOWNED_P0_SHOWN = 6;

/** A rate from 0 to 1 as a percentage with two decimals: 4.96% meets a 5% target, 5.00% does not.
 *  Every change failure rate on the page reads this way, so one rate has one value. */
export function finePercentText(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

/** The change failure rate's deploys with a confirmed break, and how many more have only
 *  unreviewed flags, as upstream's card says them. */
export function failureRateBreakdown(confirmed: number, confirmedOrPending: number): string {
  const onlyPending = confirmedOrPending - confirmed;
  const breaks = `${confirmed} ${confirmed === 1 ? "deploy" : "deploys"} with a confirmed break`;
  return onlyPending === 0
    ? `${breaks}; none with only unreviewed flags`
    : `${breaks}; ${onlyPending} more with only unreviewed flags`;
}

const CLOCK = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

/** The P0 issues no one owns, by key, each opening its issue and previewing it on hover, then
 *  how many more there are, their keys on hover. */
export function UnownedP0({ measures }: { measures: Measures }): ReactNode {
  const issues = measures.unowned_p0 ?? [];
  const rest = issues.slice(UNOWNED_P0_SHOWN);
  return (
    <div className="flex flex-col gap-1">
      <Text render={<p />} size="caption" tone="muted">
        No claim or route, as of {CLOCK.format(new Date(measures.computed_at))}
      </Text>
      {issues.length === 0 ? null : (
        <Text className="flex flex-wrap gap-x-2" render={<p />} size="caption">
          {issues.slice(0, UNOWNED_P0_SHOWN).map((issue) => (
            <IssueRef issueKey={issue.key} key={issue.key} />
          ))}
          {rest.length === 0 ? null : (
            <span
              className="text-muted-foreground"
              title={rest.map((issue) => issue.key).join(", ")}
            >
              +{rest.length} more
            </span>
          )}
        </Text>
      )}
    </div>
  );
}

/** Each measure by each of its definitions, as upstream's fold names them. */
function DefinitionFigures({ measures }: { measures: Measures["measures"] }): ReactNode {
  const frequency = measures.deploy_frequency;
  const lead = measures.lead_time;
  const perPR = measures.change_failure_rate.per_pr;
  const perDeploy = measures.change_failure_rate.per_deploy;
  const figures: { label: string; value: string; unit?: string; secondary: string }[] = [
    {
      label: "Deploy frequency",
      value: frequency.per_day.toFixed(2),
      unit: "a day",
      secondary: `${frequency.successful_deploys} successful (${frequency.deploys_with_prs} shipped a pull request, ${frequency.with_prs_per_day.toFixed(2)} a day)`,
    },
    {
      label: "Lead time, merge → production",
      value: minutesText(lead.merge_to_production.median_minutes),
      unit: "median",
      secondary: `p90 ${minutesText(lead.merge_to_production.p90_minutes)}, max ${minutesText(lead.merge_to_production.max_minutes)}`,
    },
    {
      label: "Lead time, first commit → production",
      value: minutesText(lead.first_commit_to_production.median_minutes),
      unit: "median",
      secondary: `p90 ${minutesText(lead.first_commit_to_production.p90_minutes)}`,
    },
    {
      label: "Lead time, PR opened → production",
      value: minutesText(lead.opened_to_production.median_minutes),
      unit: "median",
      secondary: `p90 ${minutesText(lead.opened_to_production.p90_minutes)}`,
    },
    {
      label: "Change failure rate, per pull request",
      value: finePercentText(perPR.rate),
      secondary: `${perPR.confirmed} confirmed (${perPR.reverts} reverts), ${perPR.pending} pending, ${perPR.rejected} rejected of ${perPR.total} pull requests. Incidents: no source yet.`,
    },
    {
      label: "Change failure rate, per deploy",
      value: finePercentText(perDeploy.rate),
      secondary: `${perDeploy.confirmed} of ${perDeploy.total} deploys; ${finePercentText(perDeploy.upper_bound_rate)} if every pending flag is confirmed`,
    },
    {
      label: "Time to restore",
      value: minutesText(measures.time_to_restore.median_minutes),
      unit: "median",
      secondary: "From a broken pull request's deploy to its fix's deploy",
    },
    {
      label: "Rework share",
      value: percentText(measures.rework_share),
      secondary: "Of the merged pull requests in the filters and window",
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" data-slot="definitions">
      {figures.map(({ label, value, unit, secondary }) => (
        <MetricFigure
          key={label}
          label={label}
          secondary={secondary}
          unit={value === "No data" ? undefined : unit}
          value={value}
        />
      ))}
    </div>
  );
}

/** A finished day's figure, in the danger tone when it misses its target. */
function DayFigure({ missed, children }: { missed: boolean; children: ReactNode }): ReactNode {
  return missed ? (
    <Text size="caption" tone="danger">
      {children}
    </Text>
  ) : (
    children
  );
}

/** The window's days, newest first, as upstream's table counts them: a finished day that misses
 *  a target says so in its figure, and the day still running is muted. */
function DayTable({ measures }: { measures: Measures }): ReactNode {
  const { targets } = measures;
  const days = [...(measures.measures.daily ?? [])].reverse();
  return (
    <Table>
      <TableCaption>Each day in UTC, newest first</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Day</TableHead>
          <TableHead numeric>Deploys</TableHead>
          <TableHead numeric>Concluded runs</TableHead>
          <TableHead numeric>Reached production</TableHead>
          <TableHead numeric>Run success</TableHead>
          <TableHead numeric>Cancelled</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {days.map((day) => (
          <TableRow className={day.partial ? "text-muted-foreground" : undefined} key={day.day}>
            <TableCell>
              {day.day}
              {day.partial ? " (so far)" : ""}
            </TableCell>
            <TableCell numeric>
              <DayFigure missed={!day.partial && day.deploys < targets.deploys_per_day}>
                {day.deploys}
              </DayFigure>
            </TableCell>
            <TableCell numeric>{day.concluded}</TableCell>
            <TableCell numeric>{day.reached_production}</TableCell>
            <TableCell numeric>
              {day.run_success_rate === null ? (
                "n/a"
              ) : (
                <DayFigure
                  missed={!day.partial && day.run_success_rate < targets.deploy_run_success_rate}
                >
                  {percentText(day.run_success_rate)}
                </DayFigure>
              )}
            </TableCell>
            <TableCell numeric>{day.cancelled}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Five measures, always in view, as upstream's strip shows them, each to the same decimals as its
 *  card and the fold. */
function Strip({ measures }: { measures: Measures["measures"] }): ReactNode {
  const stats = [
    { label: "Deploy frequency", value: `${measures.deploy_frequency.per_day.toFixed(2)} a day` },
    {
      label: "Lead time, merge → production",
      value: minutesText(measures.lead_time.merge_to_production.median_minutes),
    },
    {
      label: "Change failure rate, per pull request",
      value: finePercentText(measures.change_failure_rate.per_pr.rate),
    },
    { label: "Time to restore", value: minutesText(measures.time_to_restore.median_minutes) },
    { label: "Rework share", value: percentText(measures.rework_share) },
  ];
  return (
    <ul aria-label="Measures at a glance" className="flex flex-wrap gap-x-6 gap-y-1">
      {stats.map(({ label, value }) => (
        <li className="flex items-baseline gap-2" key={label}>
          <Text size="figure">{value}</Text>
          <Text size="caption" tone="muted">
            {label}
          </Text>
        </li>
      ))}
    </ul>
  );
}

/** Upstream's strip of five more measures, then its "Definitions & alternatives" on the gutter
 *  under it, folded: each measure by each of its definitions, then the window's days in a table. */
export function Definitions({ measures }: { measures: Measures }): ReactNode {
  return (
    <Collapsible className="flex flex-col gap-3">
      <Strip measures={measures.measures} />
      <CollapsibleTrigger
        render={<Button className="group/fold self-start" size="sm" variant="link" />}
      >
        <FoldMark />
        Definitions &amp; alternatives
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-6">
        <DefinitionFigures measures={measures.measures} />
        <DayTable measures={measures} />
      </CollapsibleContent>
    </Collapsible>
  );
}
