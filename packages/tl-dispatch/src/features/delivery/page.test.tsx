import { describe, expect, test } from "bun:test";
import { screen, within } from "@testing-library/react";

import type {
  DeliveryPipelineResponse,
  DeliveryPR,
  DeliveryRun,
  DeliveryTimelineWithMeasures,
} from "@/data/delivery";
import { renderApp } from "../../../tests/app";
import { DeliveryBody } from "./page";
import { PipelineBody } from "./pipeline";

const spread = { max_minutes: null, median_minutes: null, p90_minutes: null };
const flags = { confirmed: 0, pending: 0, rate: 0, rejected: 0, reverts: 0, total: 0 };
const freshness = {
  last_error: null,
  last_event_at: null,
  last_reconcile_at: null,
  unfetchable_count: 0,
};
const range = { from: "2026-11-01T00:00:00Z", to: "2026-11-02T00:00:00Z" };

/** A window with nothing in it: no merge, no run, no measure. */
const quiet: DeliveryTimelineWithMeasures = {
  color_counts: null,
  components: null,
  facet_counts: null,
  freshness,
  issue_titles: null,
  measures: {
    computed_at: range.to,
    flags_source: "none",
    freshness,
    measures: {
      change_failure_rate: {
        per_deploy: { ...flags, confirmed_or_pending: 0, upper_bound_rate: 0 },
        per_pr: flags,
      },
      daily: [
        {
          cancelled: 0,
          concluded: 0,
          day: "2026-11-01",
          deploys: 0,
          partial: true,
          reached_production: 0,
          run_success_rate: null,
        },
      ],
      deploy_frequency: {
        deploys_with_prs: 0,
        per_day: 0,
        successful_deploys: 0,
        with_prs_per_day: 0,
      },
      deploy_run_success: { cancelled: 0, concluded: 0, rate: null, reached_production: 0 },
      lead_time: {
        first_commit_to_production: spread,
        merge_to_production: spread,
        opened_to_merge: spread,
        opened_to_production: spread,
      },
      rework_share: 0,
      time_to_restore: { median_minutes: null },
    },
    status: {
      change_failure_rate: null,
      change_failure_rate_upper_bound: null,
      deploy_run_success: null,
      deploys_per_day: false,
      merge_to_production: null,
      merge_to_production_median: null,
      opened_to_merge: null,
      unowned_p0: true,
    },
    targets: {
      change_failure_rate: 0.05,
      deploy_run_success_rate: 0.9,
      deploys_per_day: 20,
      merge_to_production_minutes: 45,
      opened_to_merge_median_minutes: 60,
      unowned_p0: 0,
    },
    unowned_p0: null,
    window: range,
  },
  prs: null,
  runs: null,
  session_groups: null,
  session_pr_counts: null,
  session_titles: null,
  waiting: null,
  window: range,
};

const day = (date: string, deploys: number, partial = false) => ({
  cancelled: 0,
  concluded: deploys,
  day: date,
  deploys,
  partial,
  reached_production: deploys,
  run_success_rate: null,
});
const run = (id: number, startedAt: string, overrides: Partial<DeliveryRun> = {}): DeliveryRun => ({
  completed_at: startedAt,
  conclusion: "success",
  failed_jobs: null,
  head_at: startedAt,
  head_sha: `sha-${id}`,
  id,
  production: { completed_at: startedAt, conclusion: "success" },
  prs: null,
  root_failing_job: null,
  started_at: startedAt,
  url: `https://ci.example.com/runs/${id}`,
  ...overrides,
});
const pr = (number: number, repo: string, overrides: Partial<DeliveryPR> = {}): DeliveryPR => ({
  additions: null,
  author: "ana",
  components: null,
  created_at: null,
  deletions: null,
  deploy_run: null,
  deployed_at: null,
  deployed_status: "waiting",
  first_commit_at: null,
  id: `${repo}#${number}`,
  issue: null,
  issue_title: null,
  merged_at: "2026-11-01T09:00:00Z",
  number,
  parent_agent: null,
  partial: false,
  priority: null,
  repo,
  rework: false,
  sessions: null,
  title: `Change ${number}`,
  unfetchable_reason: null,
  url: `https://code.example.com/${repo}/pull/${number}`,
  ...overrides,
});

/** Two days: on the first two merges in two repositories, one shipped by a deploy, and a run that
 *  failed at its tests; on the second, still running, a rework merge that waits. */
const busy: DeliveryTimelineWithMeasures = {
  ...quiet,
  window: { from: "2026-11-01T00:00:00Z", to: "2026-11-02T12:00:00Z" },
  measures: {
    ...quiet.measures,
    targets: { ...quiet.measures.targets, deploys_per_day: 1 },
    measures: {
      ...quiet.measures.measures,
      daily: [day("2026-11-01", 1), day("2026-11-02", 0, true)],
    },
  },
  prs: [
    pr(1, "api", { deployed_at: "2026-11-01T10:00:00Z", deployed_status: "deployed" }),
    pr(2, "web"),
    pr(3, "api", { merged_at: "2026-11-02T08:00:00Z", rework: true }),
  ],
  runs: [
    run(10, "2026-11-01T09:30:00Z", { prs: [{ id: "api#1", title: "Change 1" }] }),
    run(11, "2026-11-01T11:00:00Z", {
      conclusion: "failure",
      failed_jobs: [{ completed_at: "2026-11-01T11:10:00Z", name: "tests" }],
      production: null,
      root_failing_job: { completed_at: "2026-11-01T11:10:00Z", name: "tests" },
    }),
  ],
};

/** The texts a chart's points carry, as its hidden list gives them. */
const pointsOf = (name: string) => {
  const chart = screen.getByRole("img", { name });
  const list = document.getElementById(chart.getAttribute("aria-describedby") ?? "");
  return [...(list?.querySelectorAll("li") ?? [])].map((item) => item.textContent);
};

describe("Delivery", () => {
  test("the deploys and merges are one day a column, in two lanes, each day's facts in its text", () => {
    renderApp(<DeliveryBody data={busy} />);
    const section = screen.getByRole("region", { name: "Deploys and merges" });
    expect(section.querySelector("canvas, [data-testid=delivery-chart]")).toBeNull();
    expect(pointsOf("Deploys and failed runs, each day")).toEqual([
      "Nov 1: 1 deploy, target 1, 1 pull request shipped; 1 run failed: tests (met)",
      "Nov 2: 0 deploys, target 1, 0 pull requests shipped (so far) (missed)",
    ]);
    expect(pointsOf("Merges and pull requests waiting for production, each day")).toEqual([
      "Nov 1: 2 merged (1 api, 1 web); 1 waiting for production at the day's end",
      "Nov 2: 1 merged, 1 rework; 2 waiting for production at the day's end (so far)",
    ]);
    // What waits for production is drawn faint behind the day's merges.
    const merges = screen.getByRole("img", {
      name: "Merges and pull requests waiting for production, each day",
    });
    expect(merges.querySelectorAll(".fill-track")).toHaveLength(2);
    expect(within(section).getByText("Nov 1")).toBeTruthy();
    expect(within(section).getByText("Nov 2")).toBeTruthy();
  });

  test("a window with no merge and no run draws no timeline, not an empty chart", () => {
    renderApp(<DeliveryBody data={quiet} />);
    expect(screen.queryByRole("heading", { name: "Deploys and merges" })).toBeNull();
    expect(screen.getByText("Nothing merged in this window.")).toBeTruthy();
  });

  test("every card keeps a chart slot, with its chart or empty, so a row's cards line up", () => {
    renderApp(<DeliveryBody data={quiet} />);
    const cards = within(screen.getByRole("group", { name: "Delivery measures" })).getAllByRole(
      "region"
    );
    expect(cards).toHaveLength(6);
    for (const card of cards) {
      expect(card.querySelectorAll('[data-slot="chart-slot"]')).toHaveLength(1);
    }
    // The cards with a day series draw it in their slot; a day with no runs is an empty point.
    const runs = screen.getByRole("img", { name: "Deploy runs that succeeded, each day" });
    expect(runs.closest('[data-slot="chart-slot"]')).not.toBeNull();
  });

  test("a measure with nothing measured says No data in muted body text, with no unit or p90", () => {
    renderApp(<DeliveryBody data={quiet} />);
    for (const name of ["Merge to production", "Time to restore"]) {
      const card = screen.getByRole("region", { name });
      const none = within(card).getByText("No data");
      expect(none.className.split(" ")).toEqual(
        expect.arrayContaining(["text-sm", "text-muted-foreground"])
      );
      expect(none.className).not.toContain("font-semibold");
      expect(within(card).queryByText("median")).toBeNull();
      expect(within(card).queryByText(/p90/)).toBeNull();
    }
  });

  test("no part of the page shrinks to fit its scrolling column, so the timeline keeps its height", () => {
    renderApp(<DeliveryBody data={quiet} />);
    const column = screen.getByRole("group", { name: "Delivery measures" }).parentElement;
    expect(column?.className.split(" ")).toEqual(
      expect.arrayContaining(["overflow-y-auto", "*:shrink-0"])
    );
  });
});

const cell = {
  cancelled: 0,
  failure: 0,
  median_minutes: null,
  n: 0,
  p90_minutes: null,
  success: 0,
  success_rate: null,
};
const leadCell = { max_minutes: null, median_minutes: null, n: 0, p90_minutes: null };

/** A week with no run and no merge. */
const idle: DeliveryPipelineResponse = {
  computed_at: range.to,
  days: null,
  freshness,
  merge_to_production: { days: null, total: leadCell },
  opened_to_merge: { days: null, total: leadCell },
  pr_checks: { failing_jobs: null, run: { days: null, total: cell }, slowest_jobs: null },
  production_apply: { days: null, job: "apply", total: cell },
  staging_apply: null,
  staging_e2e: null,
  targets: quiet.measures.targets,
};

describe("Pipeline", () => {
  test("a card with no day to draw keeps its chart slot empty, like every card beside it", () => {
    renderApp(<PipelineBody data={idle} />);
    const cards = within(screen.getByRole("group", { name: "Pipeline measures" })).getAllByRole(
      "region"
    );
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      const slots = card.querySelectorAll('[data-slot="chart-slot"]');
      expect(slots).toHaveLength(1);
      expect(slots[0]?.childElementCount).toBe(0);
    }
  });

  test("a workflow with no run says so, not a share of nothing, and its figure is No data", () => {
    renderApp(<PipelineBody data={idle} />);
    const card = screen.getByRole("region", { name: "Production apply" });
    expect(within(card).getByText("No runs")).toBeTruthy();
    expect(within(card).getByText("No data")).toBeTruthy();
    expect(within(card).queryByText(/runs passed|median|p90/)).toBeNull();
  });
});
