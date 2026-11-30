import { describe, expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";

import type {
  DeliveryLeadTimeTiming,
  DeliveryPipelineResponse,
  DeliveryPR,
  DeliveryRun,
  DeliveryTimelineWithMeasures,
  DeliveryTiming,
} from "@/data/delivery";
import { deliveryDisplay } from "@/data/delivery-display";
import type { DeliverySettings } from "@/data/delivery-settings";
import { useAddress } from "@/navigation/hooks";
import { api } from "@/upstream/api";
import { renderApp } from "../../../tests/app";
import { fakeDeliveryLive } from "../../../tests/live";
import { setWidth } from "../../../tests/viewport";
import { DeliveryBody, DeliveryPage, PipelinePage } from "./page";
import { PipelineBody } from "./pipeline";
import { useWindowControl } from "./window";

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

/** The address's search, beside what the test draws. */
function Address(): ReactNode {
  return <output data-testid="address">{useAddress().search}</output>;
}
const searchNow = () => screen.getByTestId("address").textContent;
const withAddress = (element: ReactNode, path: string) =>
  renderApp(
    <>
      {element}
      <Address />
    </>,
    { path }
  );

/** The columns of a lane's chart, one a day. */
const columnsOf = (name: string) => [
  ...screen
    .getByRole("img", { name })
    .querySelectorAll('[data-slot="bar-series-point"], [data-slot="merge-marks-day"]'),
];

describe("Delivery", () => {
  test("DLV-6 the runs are rows under the days, the failed first, each opening its details", () => {
    // A run still going on the second day is the newest, and still comes after the failed one.
    const running = run(12, "2026-11-02T08:30:00Z", {
      completed_at: null,
      conclusion: null,
      production: null,
    });
    renderApp(<DeliveryBody data={{ ...busy, runs: [...(busy.runs ?? []), running] }} />);
    const runs = screen.getByRole("region", { name: "Runs" });
    // Each row is the one control that opens the run's details; the link to the run is there.
    const rows = within(runs).getAllByRole("button");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("Run #11failed at tests"),
      expect.stringContaining("Run #12running"),
      expect.stringContaining("Run #10shipped 1 pull request"),
    ]);
    expect(within(runs).queryAllByRole("link")).toEqual([]);
    // Each row leads with its state's glyph, named, as the app's other states are drawn.
    const rowOf = (link: HTMLElement) => link.closest<HTMLElement>('[data-slot="list-row"]');
    expect(
      rows.map((row) =>
        within(rowOf(row) ?? row)
          .getByRole("img")
          .getAttribute("aria-label")
      )
    ).toEqual(["Failed", "Running", "Deployed"]);
  });

  test("DLV-6 a window with no run says so under Runs", () => {
    renderApp(<DeliveryBody data={quiet} />);
    const runs = screen.getByRole("region", { name: "Runs" });
    expect(within(runs).getByText("No deploy ran in this window.")).toBeTruthy();
  });

  test("DLV-5 a click on a day, in either lane, narrows the window to that whole UTC day", () => {
    withAddress(<DeliveryBody data={busy} />, "/delivery?window=7d");
    const deploys = columnsOf("Deploys and failed runs, each day");
    fireEvent.click(deploys[1]?.firstElementChild ?? document.body);
    expect(searchNow()).toBe("?from=2026-11-02T00%3A00%3A00.000Z&to=2026-11-03T00%3A00%3A00.000Z");
    const merges = columnsOf("Merges and pull requests waiting for production, each day");
    fireEvent.click(merges[0]?.firstElementChild ?? document.body);
    expect(searchNow()).toBe("?from=2026-11-01T00%3A00%3A00.000Z&to=2026-11-02T00%3A00%3A00.000Z");
  });

  test("the deploys and merges are one day a column, in two lanes, each day's facts in its text", () => {
    renderApp(<DeliveryBody data={busy} />);
    const section = screen.getByRole("region", { name: "Deploys and merges" });
    expect(section.querySelector("canvas, [data-testid=delivery-chart]")).toBeNull();
    expect(pointsOf("Deploys and failed runs, each day")).toEqual([
      "Nov 1: 1 deploy, target 1, 1 pull request shipped; 1 run failed: tests",
      "Nov 2: 0 deploys, target 1, 0 pull requests shipped (so far)",
    ]);
    // The card says in words whether each day met the target, which upstream's bars told by colour.
    expect(pointsOf("Deploys each day")).toEqual([
      "2026-11-01: 1 deploy, target 1 met",
      "2026-11-02: 0 deploys, target 1 missed (so far)",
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
    // The day still running is named Today under its column, and drawn in the same tones.
    expect(within(section).getByText("Today")).toBeTruthy();
    expect(within(section).queryByText("Nov 2")).toBeNull();
    // Class strings, not the elements, so a failure prints a short list.
    const faded = [...document.querySelectorAll("rect")]
      .map((rect) => rect.getAttribute("class") ?? "")
      .filter((name) => name.includes("opacity"));
    expect(faded).toEqual([]);
  });

  test("DLV-48 the day still running is drawn in the same tones as a finished day", () => {
    const daily = [day("2026-11-01", 2), day("2026-11-02", 3, true)];
    renderApp(
      <DeliveryBody
        data={{
          ...busy,
          measures: { ...busy.measures, measures: { ...busy.measures.measures, daily } },
        }}
      />
    );
    for (const name of ["Deploys and failed runs, each day", "Deploys each day"]) {
      const points = [
        ...screen.getByRole("img", { name }).querySelectorAll('[data-slot="bar-series-point"]'),
      ];
      expect(
        points.map((point) => point.querySelectorAll("rect")[1]?.getAttribute("class"))
      ).toEqual(["fill-faint-foreground", "fill-faint-foreground"]);
    }
    const marks = [...document.querySelectorAll('[data-slot="merge-mark"]')];
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark.getAttribute("class")).not.toContain("opacity");
  });

  test("each lane is on its own largest day: a day of none is the stub, a day of one a 4 px bar, and the target is words", () => {
    const daily = [day("2026-11-01", 10), day("2026-11-02", 1), day("2026-11-03", 0)];
    const scaled: DeliveryTimelineWithMeasures = {
      ...busy,
      measures: {
        ...busy.measures,
        targets: { ...busy.measures.targets, deploys_per_day: 20 },
        measures: { ...busy.measures.measures, daily },
      },
    };
    renderApp(<DeliveryBody data={scaled} />);
    for (const name of ["Deploys and failed runs, each day", "Deploys each day"]) {
      const chart = screen.getByRole("img", { name });
      // No target line: a target of 20 at the top would leave one deploy a 1 px dash.
      expect(chart.querySelector('[data-slot="bar-series-target"]')).toBeNull();
      const points = [...chart.querySelectorAll('[data-slot="bar-series-point"]')];
      expect(points.map((point) => point.getAttribute("data-kind"))).toEqual([
        "neutral",
        "neutral",
        "empty",
      ]);
      const drawn = points.map((point) => point.querySelectorAll("rect")[1]);
      expect(drawn.map((rect) => rect?.getAttribute("height"))).toEqual(["28", "4", "2"]);
      expect(drawn.map((rect) => rect?.getAttribute("class"))).toEqual([
        "fill-faint-foreground",
        "fill-faint-foreground",
        "fill-track",
      ]);
    }
    // One key line: the merges' colours, then the tones the lanes draw in, then the target.
    const key = document.querySelector('[data-slot="delivery-timeline-key"]');
    expect(key?.firstElementChild?.getAttribute("data-slot")).toBe("delivery-merge-key");
    expect(key?.lastElementChild?.textContent).toBe(
      "DeployedWaiting for productionTarget 20 deploys a day"
    );
    expect(
      [...(key?.lastElementChild?.querySelectorAll("span[aria-hidden]") ?? [])].map(
        (swatch) => swatch.className
      )
    ).toEqual([
      expect.stringContaining("bg-faint-foreground"),
      expect.stringContaining("bg-track"),
    ]);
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
    for (const name of ["Merge to production", "Opened to merge"]) {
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
    const column = screen
      .getByRole("group", { name: "Delivery measures" })
      .closest<HTMLElement>(".overflow-y-auto");
    expect(column?.className.split(" ")).toEqual(
      expect.arrayContaining(["overflow-y-auto", "*:shrink-0"])
    );
  });
});

const cell: DeliveryTiming["total"] = {
  cancelled: 0,
  failure: 0,
  median_minutes: null,
  n: 0,
  p90_minutes: null,
  success: 0,
  success_rate: null,
};
const leadCell: DeliveryLeadTimeTiming["total"] = {
  max_minutes: null,
  median_minutes: null,
  n: 0,
  p90_minutes: null,
};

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

/** A run day of the Pipeline, with nothing run unless `of` says. */
const runDay = (day: string, partial = false, of: Partial<typeof cell> = {}) => ({
  ...cell,
  day,
  partial,
  ...of,
});
/** A lead-time day of the Pipeline, with nothing merged unless `of` says. */
const leadDay = (day: string, partial = false, of: Partial<typeof leadCell> = {}) => ({
  ...leadCell,
  day,
  partial,
  ...of,
});

/** Two days, the second still running: PR checks that passed 5 of 6, a slow job and a failing
 *  one, every stage named, merges to production that miss their target and pull requests opened
 *  to merge that meet theirs. */
const week: DeliveryPipelineResponse = {
  ...idle,
  computed_at: "2026-11-02T12:00:00Z",
  days: ["2026-11-01", "2026-11-02"],
  pr_checks: {
    run: {
      days: [
        runDay("2026-11-01", false, {
          cancelled: 1,
          failure: 1,
          median_minutes: 12,
          n: 4,
          p90_minutes: 20,
          success: 3,
          success_rate: 0.75,
        }),
        runDay("2026-11-02", true, {
          median_minutes: 8,
          n: 2,
          p90_minutes: 9,
          success: 2,
          success_rate: 1,
        }),
      ],
      total: {
        cancelled: 1,
        failure: 1,
        median_minutes: 10,
        n: 6,
        p90_minutes: 19,
        success: 5,
        success_rate: 5 / 6,
      },
    },
    slowest_jobs: [
      {
        name: "tests",
        days: [
          runDay("2026-11-01", false, { median_minutes: 6, n: 50, p90_minutes: 9 }),
          runDay("2026-11-02", true, { median_minutes: 5, n: 3, p90_minutes: 7 }),
        ],
        total: { ...cell, median_minutes: 6, n: 53, p90_minutes: 9, success_rate: 0.96 },
      },
    ],
    failing_jobs: [
      {
        failures: 2,
        last_failed_at: "2026-11-02T09:00:00Z",
        last_run_url: "https://ci.example.com/runs/41",
        name: "lint",
        results: 8,
      },
    ],
  },
  production_apply: {
    days: [runDay("2026-11-01"), runDay("2026-11-02", true)],
    job: "apply-production",
    total: cell,
  },
  staging_apply: { days: null, job: "apply-staging", total: cell },
  staging_e2e: { days: null, job: "e2e-gate", total: cell },
  merge_to_production: {
    days: [
      leadDay("2026-11-01", false, {
        max_minutes: 75,
        median_minutes: 40,
        n: 2,
        p90_minutes: 70,
      }),
      leadDay("2026-11-02", true, {
        max_minutes: 30,
        median_minutes: 30,
        n: 1,
        p90_minutes: 30,
      }),
    ],
    total: { max_minutes: 75, median_minutes: 35, n: 3, p90_minutes: 70 },
  },
  opened_to_merge: {
    days: [
      leadDay("2026-11-01", false, {
        max_minutes: 210,
        median_minutes: 100,
        n: 2,
        p90_minutes: 200,
      }),
      leadDay("2026-11-02", true),
    ],
    total: { max_minutes: 210, median_minutes: 100, n: 2, p90_minutes: 200 },
  },
  targets: {
    ...quiet.measures.targets,
    merge_to_production_minutes: 60,
    opened_to_merge_median_minutes: 120,
  },
};

describe("Pipeline", () => {
  const card = (name: string) => screen.getByRole("region", { name });
  /** A card's figures, each as its term, its value and its second line. */
  const figures = (name: string) =>
    [...card(name).querySelectorAll('[data-slot="metric-figure"]')].map((figure) =>
      [...figure.children].map((part) => part.textContent)
    );
  /** A chart's days, each as its text and the kinds of its bar and the faint one behind it. */
  const bars = (name: string) =>
    [...screen.getByRole("img", { name }).querySelectorAll('[data-slot="bar-series-point"]')].map(
      (point) => [
        point.getAttribute("data-kind"),
        [...point.querySelectorAll("rect")].slice(1).map((rect) => rect.getAttribute("class")),
      ]
    );
  const texts = (name: string) =>
    [
      ...(document
        .getElementById(screen.getByRole("img", { name }).getAttribute("aria-describedby") ?? "")
        ?.querySelectorAll("li") ?? []),
    ].map((item) => item.textContent);

  test("DLV-50 a folded note says what the days count, and the key names the faint p90 and today's bar", async () => {
    renderApp(<PipelineBody data={idle} />);
    // The note is folded under Definitions, so the cards lead the page.
    expect(document.querySelector('[data-slot="pipeline-note"]')).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Definitions" }));
    const note = document.querySelector('[data-slot="pipeline-note"]');
    expect(note?.textContent).toContain("Each day holds the runs that started on it.");
    expect(note?.textContent).toContain("The timeline's window and filters do not apply here.");
    expect(note?.textContent).toContain("Times are wall clock.");
    expect(note?.textContent).toContain("cancelled runs and jobs are counted beside it, not in it");
    expect(note?.className).toContain("max-w-180");
    // The key names the faint p90 behind each median, and that each card's last bar is today.
    const key = document.querySelector('[data-slot="pipeline-key"]');
    expect(key?.textContent).toBe(
      "Faint: the p90, behind each medianEach card's last bar is today, so far"
    );
    expect(key?.querySelector("span[aria-hidden]")?.className).toContain("bg-track");
  });

  test("DLV-50 today's bars are drawn in the day's own tones, none faded", () => {
    renderApp(<PipelineBody data={week} />);
    const charts = screen.getAllByRole("img");
    expect(charts.length).toBeGreaterThan(0);
    // Class strings, not the elements, so a failure prints a short list.
    const faded = [...document.querySelectorAll("rect")]
      .map((rect) => rect.getAttribute("class") ?? "")
      .filter((name) => name.includes("opacity"));
    expect(faded).toEqual([]);
  });

  test("DLV-51 the cards are upstream's, in its order, each saying what it measures, and a stage the settings do not name has none", () => {
    const { unmount } = renderApp(<PipelineBody data={week} />);
    const cards = () =>
      within(screen.getByRole("group", { name: "Pipeline measures" }))
        .getAllByRole("region")
        .map((region) => [
          region.querySelector("h1, h2, h3, h4")?.textContent,
          region.querySelector("p")?.textContent,
        ]);
    expect(cards()).toEqual([
      ["PR CI", "PR checks on a pull request, from the run's start to its last job"],
      ["Staging end-to-end gate", "e2e-gate"],
      ["Deploy to staging", "apply-staging"],
      ["Deploy to production", "apply-production"],
      ["Merge to production", "Lead time, pull requests by the day they merged"],
      ["PR open to merge", "Opened to merged, every merged pull request, by the day it merged"],
    ]);
    unmount();
    renderApp(<PipelineBody data={idle} />);
    expect(cards().map(([title]) => title)).toEqual([
      "PR CI",
      "Deploy to production",
      "Merge to production",
      "PR open to merge",
    ]);
  });

  test("DLV-52 the cards stand in columns that follow the page's width, up to six", () => {
    renderApp(<PipelineBody data={week} />);
    const grid = screen.getByRole("group", { name: "Pipeline measures" });
    expect(grid.className).toContain("@container");
    expect(grid.firstElementChild?.className.split(" ")).toEqual(
      expect.arrayContaining(["grid-cols-1", "@min-[83.25rem]:grid-cols-6"])
    );
  });

  test("DLV-53 a run card gives today's and the seven days' median, p90 and runs", () => {
    renderApp(<PipelineBody data={week} />);
    expect(figures("PR CI")).toEqual([
      ["Today", "8 minmedian", "p90 9 min · 2 runs"],
      ["Last 7 days", "10 minmedian", "p90 19 min · 6 runs"],
    ]);
    // With no run, each figure is No data under its term.
    expect(figures("Deploy to production")).toEqual([
      ["Today", "No data"],
      ["Last 7 days", "No data"],
    ]);
  });

  test("DLV-54 a run card draws each day's median with its p90 faint behind it, and each day says both", () => {
    renderApp(<PipelineBody data={week} />);
    expect(bars("PR CI, median and p90 each day")).toEqual([
      ["neutral", ["fill-track", "fill-faint-foreground"]],
      ["neutral", ["fill-track", expect.stringContaining("fill-faint-foreground")]],
    ]);
    expect(texts("PR CI, median and p90 each day")).toEqual([
      "Nov 1: median 12 min, p90 20 min, 4 runs",
      "Nov 2 (today, so far): median 8 min, p90 9 min, 2 runs",
    ]);
    expect(texts("Deploy to production, median and p90 each day")).toEqual([
      "Nov 1: no runs",
      "Nov 2 (today, so far): no runs",
    ]);
  });

  test("DLV-55 a run card says today's and the seven days' success with their counts, and draws each day's", () => {
    renderApp(<PipelineBody data={week} />);
    const success = (name: string) =>
      card(name).querySelector('[data-slot="pipeline-success"]')?.textContent;
    expect(success("PR CI")).toBe("Success today 100% (2 of 2), 7 days 83% (5 of 6)");
    expect(texts("PR CI, success each day")).toEqual([
      "Nov 1: 75% success",
      "Nov 2 (today, so far): 100% success",
    ]);
    // With no run in the seven days it says so, not a share of nothing.
    expect(success("Deploy to production")).toBe("No runs in 7 days");
  });

  test("DLV-56 a run card counts the seven days' cancelled runs beside the success, not in it", () => {
    renderApp(<PipelineBody data={week} />);
    expect(within(card("PR CI")).getByText("1 cancelled in 7 days, not counted")).toBeDefined();
  });

  test("DLV-57 a lead-time card judges its target: merge to production on the longest change, open to merge on the median, strictly under it", () => {
    const { unmount } = renderApp(<PipelineBody data={week} />);
    expect(within(card("Merge to production")).getByText("Missed")).toBeDefined();
    expect(within(card("PR open to merge")).getByText("Met")).toBeDefined();
    unmount();
    // A longest change of exactly the target misses it; with nothing merged there is no verdict.
    renderApp(
      <PipelineBody
        data={{
          ...week,
          merge_to_production: {
            ...week.merge_to_production,
            total: { ...week.merge_to_production.total, max_minutes: 60 },
          },
          opened_to_merge: { days: null, total: leadCell },
        }}
      />
    );
    expect(within(card("Merge to production")).getByText("Missed")).toBeDefined();
    expect(within(card("PR open to merge")).queryByText(/^(Met|Missed)$/)).toBeNull();
  });

  test("DLV-58 a lead-time card gives its figures, the judged value today and over the week, and its target in words", () => {
    renderApp(<PipelineBody data={week} />);
    expect(figures("Merge to production")).toEqual([
      ["Today", "30 minmedian", "p90 30 min · 1 pull request"],
      ["Last 7 days", "35 minmedian", "p90 1.2 h · 3 pull requests"],
    ]);
    const judged = (name: string) => card(name).querySelector('[data-slot="pipeline-judged"]');
    expect(judged("Merge to production")?.textContent).toBe("Longest today 30 min, 7 days 1.3 h");
    // The judged figure stays in the line's own size and tone; the card's badge gives the verdict.
    expect(judged("Merge to production")?.children).toHaveLength(0);
    expect(within(card("Merge to production")).getByText("Missed")).toBeDefined();
    expect(judged("PR open to merge")?.textContent).toBe("Median today No data, 7 days 1.7 h");
    expect(
      within(card("Merge to production")).getByText(
        "Target under 1.0 h for every change, the dashed line"
      )
    ).toBeDefined();
    expect(
      within(card("PR open to merge")).getByText("Target median under 2.0 h, the dashed line")
    ).toBeDefined();
  });

  test("DLV-59 a lead-time card draws each day's median and p90 against the dashed target, met under it", () => {
    renderApp(<PipelineBody data={week} />);
    const chart = screen.getByRole("img", { name: "Merge to production, median and p90 each day" });
    expect(chart.querySelector('[data-slot="bar-series-target"]')).not.toBeNull();
    expect(bars("Merge to production, median and p90 each day")).toEqual([
      ["met", ["fill-danger-faint", "fill-success"]],
      ["met", ["fill-success-faint", expect.stringContaining("fill-success")]],
    ]);
    expect(texts("Merge to production, median and p90 each day")[0]).toBe(
      "Nov 1: median 40 min, p90 1.2 h, 2 pull requests (bar met, faint bar missed)"
    );
  });

  test("DLV-60 the slowest jobs give today's and the week's figures, the success and each day's spread, and with none say so", () => {
    const { unmount } = renderApp(<PipelineBody data={week} />);
    const table = screen.getByRole("table", { name: "Slowest jobs" });
    expect(
      within(table)
        .getAllByRole("row")
        .map((row) => [...row.children].slice(0, 8).map((cell) => cell.textContent))
    ).toEqual([
      [
        "Job",
        "Today median",
        "Today p90",
        "Today",
        "7-day median",
        "7-day p90",
        "7 days",
        "Success",
      ],
      ["tests", "5 min", "7 min", "3", "6 min", "9 min", "53", "96%"],
    ]);
    expect(texts("tests, median and p90 each day")).toEqual([
      "Nov 1: median 6 min, p90 9 min, 50 results",
      "Nov 2 (today, so far): median 5 min, p90 7 min, 3 results",
    ]);
    expect(
      screen.getByText(
        "Ranked by their 7-day median; a job needs 50 timed results in the 7 days to be ranked."
      )
    ).toBeDefined();
    unmount();
    renderApp(<PipelineBody data={idle} />);
    expect(screen.getByText("No job has 50 timed results yet.")).toBeDefined();
  });

  test("DLV-61 the jobs that failed in the last 24 hours give their failures, of how many, the share and the last one's age, linked to its run", () => {
    const { unmount } = renderApp(<PipelineBody data={week} />);
    const table = screen.getByRole("table", { name: "Failing jobs" });
    const rows = within(table).getAllByRole("row");
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
      ["Job", "Failures", "Of runs", "Failure share", "Last failure"],
      ["lint", "2", "8", "25%", expect.stringContaining("3h")],
    ]);
    const last = within(table).getByRole("link");
    expect(last.getAttribute("href")).toBe("https://ci.example.com/runs/41");
    expect(rows[1]?.children[1]?.firstElementChild?.className).toContain("text-danger");
    unmount();
    renderApp(<PipelineBody data={idle} />);
    expect(screen.getByText("No job failed in the last 24 hours.")).toBeDefined();
  });

  test("a card with no day to draw keeps its charts' places empty, like every card beside it", () => {
    renderApp(<PipelineBody data={idle} />);
    const cards = within(screen.getByRole("group", { name: "Pipeline measures" })).getAllByRole(
      "region"
    );
    expect(cards).toHaveLength(4);
    for (const region of cards) {
      for (const slot of region.querySelectorAll(
        '[data-slot="chart-slot"], [data-slot="spread-slot"]'
      )) {
        expect(slot.childElementCount).toBe(0);
      }
      expect(region.querySelectorAll('[data-slot="spread-slot"]')).toHaveLength(1);
    }
  });
});

describe("the Pipeline page", () => {
  async function open(path: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    renderApp(<PipelinePage />, { client, path });
    return { live, sub: await live.subscription("pipeline") };
  }

  test("DLV-49 the page names its seven UTC days and when Dispatch answered", async () => {
    const { live, sub } = await open("/pipeline");
    try {
      live.answer(sub, week);
      const days = await waitFor(() => {
        const line = document.querySelector('[data-slot="pipeline-days"]');
        expect(line).not.toBeNull();
        return line;
      });
      expect(days?.textContent).toMatch(/^Last 7 days, Nov 1 – Nov 2 \(UTC\) · Answered .+/);
    } finally {
      live.stop();
    }
  });

  test("DLV-62 while the pipeline is out the page holds the cards' frames, and a refusal offers Retry, which asks again", async () => {
    const { live, sub } = await open("/pipeline");
    try {
      expect(await screen.findByRole("status", { name: "Loading the pipeline" })).toBeDefined();
      live.refuse(sub, "internal", "the store is down");
      await screen.findByText("Could not load the pipeline.");
      await userEvent.click(screen.getByRole("button", { name: "Retry" }));
      const again = await waitFor(async () => {
        const next = await live.subscription("pipeline");
        expect(next).not.toBe(sub);
        return next;
      });
      live.answer(again, week);
      expect(await screen.findByRole("group", { name: "Pipeline measures" })).toBeDefined();
    } finally {
      live.stop();
    }
  });

  test("DLV-63 `?at=` pins the days Dispatch is asked for, and a failure's age counts to the answer", async () => {
    const { live, sub } = await open("/pipeline?at=2026-11-02T12%3A00%3A00Z");
    try {
      expect(live.pipelineAt()).toBe("2026-11-02T12:00:00Z");
      live.answer(sub, week);
      const table = await screen.findByRole("table", { name: "Failing jobs" });
      expect(within(table).getByRole("link").textContent).toContain("3h");
    } finally {
      live.stop();
    }
  });
});

/** The window's menu and its custom range's row, placed as the page places them. */
function WindowControl(): ReactNode {
  const { control, range } = useWindowControl();
  return (
    <>
      {control}
      {range}
    </>
  );
}

const pickWindow = async (user: UserEvent, now: string, name: string) => {
  await user.click(screen.getByRole("button", { name: `Window: ${now}` }));
  await user.click(await screen.findByRole("menuitemradio", { name }));
};

describe("Delivery's window", () => {
  test("DLV-1 a preset writes `window`, and the 28 days, the default, writes nothing", async () => {
    const user = userEvent.setup();
    withAddress(<WindowControl />, "/delivery");
    await pickWindow(user, "Last 28 days", "Last 7 days");
    expect(searchNow()).toBe("?window=7d");
    await user.click(await screen.findByRole("button", { name: "Window: Last 7 days" }));
    const checked = await screen.findByRole("menuitemradio", { name: "Last 7 days" });
    expect(checked.getAttribute("aria-checked")).toBe("true");
    await user.click(screen.getByRole("menuitemradio", { name: "Last 28 days" }));
    expect(searchNow()).toBe("");
  });

  test("DLV-2 a custom range writes `from` and `to` as whole UTC days, its last day included", async () => {
    const user = userEvent.setup();
    withAddress(<WindowControl />, "/delivery?window=14d");
    expect(screen.queryByRole("form", { name: "Custom range" })).toBeNull();
    await pickWindow(user, "Last 14 days", "Custom range…");
    const form = await screen.findByRole("form", { name: "Custom range" });
    fireEvent.change(within(form).getByLabelText("From"), { target: { value: "2026-11-01" } });
    fireEvent.change(within(form).getByLabelText("To"), { target: { value: "2026-11-07" } });
    await user.click(within(form).getByRole("button", { name: "Apply" }));
    expect(searchNow()).toBe("?from=2026-11-01T00%3A00%3A00.000Z&to=2026-11-08T00%3A00%3A00.000Z");
    expect(screen.queryByRole("form", { name: "Custom range" })).toBeNull();
    expect(await screen.findByRole("button", { name: "Window: Nov 1 – Nov 7" })).toBeTruthy();
  });

  test("DLV-3 a range named by the address is the control's, its fields filled with its days", async () => {
    const user = userEvent.setup();
    withAddress(<WindowControl />, "/delivery?from=2026-11-03T00:00:00Z&to=2026-11-04T00:00:00Z");
    await user.click(screen.getByRole("button", { name: "Window: Nov 3" }));
    const custom = await screen.findByRole("menuitemradio", { name: "Custom range…" });
    expect(custom.getAttribute("aria-checked")).toBe("true");
    await user.click(custom);
    const form = await screen.findByRole("form", { name: "Custom range" });
    expect(within(form).getByLabelText("From").getAttribute("value")).toBe("2026-11-03");
    expect(within(form).getByLabelText("To").getAttribute("value")).toBe("2026-11-03");
  });

  test("the menu ends a window on the last day it holds any of, the day its chart ends on", () => {
    const { unmount } = withAddress(
      <WindowControl />,
      "/delivery?from=2026-08-30T00:00:00Z&to=2026-09-27T20:00:00Z"
    );
    expect(screen.getByRole("button", { name: "Window: Aug 30 – Sep 27" })).toBeTruthy();
    unmount();
    withAddress(<WindowControl />, "/delivery?from=2026-08-30T00:00:00Z&to=2026-09-27T00:00:00Z");
    expect(screen.getByRole("button", { name: "Window: Aug 30 – Sep 26" })).toBeTruthy();
  });

  test("DLV-4 a range that ends before it starts, or spans over 84 days, is refused and not written", async () => {
    const user = userEvent.setup();
    withAddress(<WindowControl />, "/delivery?window=7d");
    await pickWindow(user, "Last 7 days", "Custom range…");
    const form = await screen.findByRole("form", { name: "Custom range" });
    fireEvent.change(within(form).getByLabelText("From"), { target: { value: "2026-11-07" } });
    fireEvent.change(within(form).getByLabelText("To"), { target: { value: "2026-11-01" } });
    await user.click(within(form).getByRole("button", { name: "Apply" }));
    expect(within(form).getByRole("alert").textContent).toBe(
      "The window's end must not come before its start."
    );
    fireEvent.change(within(form).getByLabelText("From"), { target: { value: "2026-01-01" } });
    fireEvent.change(within(form).getByLabelText("To"), { target: { value: "2026-11-01" } });
    await user.click(within(form).getByRole("button", { name: "Apply" }));
    expect(within(form).getByRole("alert").textContent).toContain("at most 84 days");
    expect(searchNow()).toBe("?window=7d");
    await user.click(within(form).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "Custom range" })).toBeNull();
    expect(searchNow()).toBe("?window=7d");
  });
});

const NOT_CONFIGURED = "DELIVERY_NOT_CONFIGURED";
const notConfigured =
  "delivery is not configured; set delivery_settings through PUT /api/v1/settings/delivery";

/** The record a first save stores. */
const saved: DeliverySettings = {
  deploy_repo: "acme/widgets",
  deploy_workflow_path: ".github/workflows/deploy.yml",
  excluded_repos: [],
  last_error: null,
  last_event_at: null,
  last_reconcile_at: null,
  population_authors: ["octocat"],
  pr_checks_rollup_job_name: null,
  pr_checks_workflow_path: ".github/workflows/pr-checks.yml",
  production_job_names: ["widgets-release"],
  production_apply_step_name: null,
  staging_apply_job_name: null,
  staging_e2e_job_name: null,
  updated_at: "2026-11-01T12:00:00Z",
  updated_by: { id: "alice@example.com", kind: "user" },
};

describe("Delivery's measures", () => {
  const lead = (median: number, p90: number, max: number) => ({
    max_minutes: max,
    median_minutes: median,
    p90_minutes: p90,
  });
  /** A window with every measure measured, Dispatch's flags among them. */
  const measured: DeliveryTimelineWithMeasures = {
    ...quiet,
    measures: {
      ...quiet.measures,
      computed_at: "2026-11-01T15:04:00Z",
      flags_source: "github",
      measures: {
        ...quiet.measures.measures,
        change_failure_rate: {
          per_deploy: {
            confirmed: 1,
            confirmed_or_pending: 3,
            pending: 2,
            rate: 0.0496,
            rejected: 0,
            reverts: 0,
            total: 20,
            upper_bound_rate: 0.15,
          },
          per_pr: { confirmed: 2, pending: 1, rate: 0.04, rejected: 3, reverts: 1, total: 50 },
        },
        daily: [
          { ...day("2026-10-30", 0), concluded: 0, reached_production: 0 },
          {
            ...day("2026-10-31", 3),
            cancelled: 1,
            concluded: 4,
            reached_production: 3,
            run_success_rate: 0.75,
          },
          {
            ...day("2026-11-01", 1, true),
            cancelled: 0,
            concluded: 2,
            reached_production: 1,
            run_success_rate: 0.5,
          },
        ],
        deploy_frequency: {
          deploys_with_prs: 3,
          per_day: 2,
          successful_deploys: 4,
          with_prs_per_day: 1.5,
        },
        deploy_run_success: { cancelled: 1, concluded: 6, rate: 4 / 6, reached_production: 4 },
        lead_time: {
          first_commit_to_production: lead(300, 600, 900),
          merge_to_production: lead(30, 40, 90),
          opened_to_merge: lead(50, 80, 100),
          opened_to_production: lead(120, 200, 400),
        },
        rework_share: 0.25,
        time_to_restore: { median_minutes: 75 },
      },
      status: {
        ...quiet.measures.status,
        change_failure_rate: true,
        change_failure_rate_upper_bound: false,
        merge_to_production: false,
        merge_to_production_median: true,
        unowned_p0: false,
      },
      unowned_p0: Array.from({ length: 8 }, (_, index) => ({
        key: `ACME-${index + 1}`,
        title: `Outage ${index + 1}`,
      })),
    },
  };
  const card = (name: string) => screen.getByRole("region", { name });
  /** Each definition's term and what it says, in order. */
  const definitions = () =>
    [...document.querySelectorAll('[data-slot="definitions"] [data-slot="metric-figure"]')].map(
      (figure) => figure.textContent
    );

  test("DLV-25 the change failure rate is per deploy to two decimals, up to its upper bound with its own verdict, and each deploy's flags counted", () => {
    renderApp(<DeliveryBody data={measured} />);
    const rate = card("Change failure rate");
    expect(within(rate).getByText("4.96%")).toBeDefined();
    expect(within(rate).getByText("Met")).toBeDefined();
    expect(rate.textContent).toContain(
      "Up to 15.00% if every pending flag is confirmed, target missed. 1 deploy with a confirmed break; 2 more with only unreviewed flags."
    );
  });

  test("DLV-25 with no flag source the card says flags arrive with flag confirmation", () => {
    renderApp(<DeliveryBody data={quiet} />);
    const rate = card("Change failure rate");
    expect(within(rate).getByText("Flags arrive with flag confirmation")).toBeDefined();
    expect(rate.textContent).not.toContain("Up to");
  });

  test("DLV-26 merge to production is judged for every change, with its max, and says whether its median meets the target", () => {
    renderApp(<DeliveryBody data={measured} />);
    const merge = card("Merge to production");
    expect(within(merge).getByText("Missed")).toBeDefined();
    expect(merge.textContent).toContain("Target under 45 min for every change");
    expect(merge.textContent).toContain("p90 40 min, max 1.5 h");
    expect(merge.textContent).toContain("Median target met");
    expect(merge.textContent).toContain("Pull requests merged in the window and deployed");
    expect(card("Opened to merge").textContent).toContain(
      "Every pull request merged in the window"
    );
  });

  test("DLV-27 the deploy runs say how many were cancelled and not counted", () => {
    renderApp(<DeliveryBody data={measured} />);
    expect(card("Run success").textContent).toContain("4 of 6 runs; 1 cancelled, not counted");
  });

  test("DLV-28 the P0 issues with no owner are counted on their target, as of the answer, the first six by key and the rest as a number", () => {
    renderApp(<DeliveryBody data={measured} />);
    const p0 = card("P0 issues with no owner");
    expect(within(p0).getByText("8")).toBeDefined();
    expect(within(p0).getByText("Missed")).toBeDefined();
    expect(p0.textContent).toContain("Target 0");
    expect(p0.textContent).toMatch(/No claim or route, as of \d/);
    const links = within(p0).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "ACME-1",
      "ACME-2",
      "ACME-3",
      "ACME-4",
      "ACME-5",
      "ACME-6",
    ]);
    expect(links[0]?.getAttribute("href")).toBe("/issues/ACME-1");
    expect(within(p0).getByText("+2 more").getAttribute("title")).toBe("ACME-7, ACME-8");
  });

  test("DLV-29 a strip under the cards keeps five more measures in view, the fold closed", () => {
    renderApp(<DeliveryBody data={measured} />);
    const strip = screen.getByRole("list", { name: "Measures at a glance" });
    expect(
      within(strip)
        .getAllByRole("listitem")
        .map((stat) => stat.textContent)
    ).toEqual([
      "2.00 a dayDeploy frequency",
      "30 minLead time, merge \u2192 production",
      "4.00%Change failure rate, per pull request",
      "1.3 hTime to restore",
      "25%Rework share",
    ]);
  });

  test("DLV-29 a measure has one value on the page: its card, the strip and the fold round it alike", async () => {
    renderApp(<DeliveryBody data={measured} />);
    const strip = screen.getByRole("list", { name: "Measures at a glance" });
    expect(card("Deploys").textContent).toContain("2.00a day");
    expect(within(strip).getByText("2.00 a day")).toBeDefined();
    expect(card("Change failure rate").textContent).toContain("4.96%");
    await userEvent.click(screen.getByRole("button", { name: "Definitions & alternatives" }));
    expect(definitions()).toContain(
      "Change failure rate, per deploy4.96%1 of 20 deploys; 15.00% if every pending flag is confirmed"
    );
    // The fold's control is on the gutter under the strip, not at the strip's end.
    const fold = screen.getByRole("button", { name: "Definitions & alternatives" });
    expect(fold.className).toContain("self-start");
    expect(fold.previousElementSibling).toBe(strip);
  });

  test("DLV-29 the folded definitions give both other lead times, both failure rates, the time to restore and the rework share", async () => {
    renderApp(<DeliveryBody data={measured} />);
    expect(definitions()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Definitions & alternatives" }));
    expect(definitions()).toEqual([
      "Deploy frequency2.00a day4 successful (3 shipped a pull request, 1.50 a day)",
      "Lead time, merge \u2192 production30 minmedianp90 40 min, max 1.5 h",
      "Lead time, first commit \u2192 production5.0 hmedianp90 10.0 h",
      "Lead time, PR opened \u2192 production2.0 hmedianp90 3.3 h",
      "Change failure rate, per pull request4.00%2 confirmed (1 reverts), 1 pending, 3 rejected of 50 pull requests. Incidents: no source yet.",
      "Change failure rate, per deploy4.96%1 of 20 deploys; 15.00% if every pending flag is confirmed",
      "Time to restore1.3 hmedianFrom a broken pull request's deploy to its fix's deploy",
      "Rework share25%Of the merged pull requests in the filters and window",
    ]);
  });

  test("DLV-30 the folded table counts each day's runs, newest first, the day still running marked", async () => {
    renderApp(<DeliveryBody data={measured} />);
    await userEvent.click(screen.getByRole("button", { name: "Definitions & alternatives" }));
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows.map((row) => row.textContent)).toEqual([
      "DayDeploysConcluded runsReached productionRun successCancelled",
      "2026-11-01 (so far)12150%0",
      "2026-10-3134375%1",
      "2026-10-30000n/a0",
    ]);
    const missed = [...screen.getByRole("table").querySelectorAll(".text-danger")].map(
      (cell) => cell.textContent
    );
    expect(missed).toEqual(["3", "75%", "0"]);
  });

  test("DLV-45 the six cards each give their target and the verdict on it, and a measure with no verdict has no badge", () => {
    renderApp(<DeliveryBody data={measured} />);
    const names = [
      "Deploys",
      "Run success",
      "Merge to production",
      "Opened to merge",
      "Change failure rate",
      "P0 issues with no owner",
    ];
    const cards = within(screen.getByRole("group", { name: "Delivery measures" })).getAllByRole(
      "region"
    );
    expect(cards).toHaveLength(6);
    const verdicts = names.map((name) => {
      const region = card(name);
      expect(within(region).getAllByText(/^Target /)).toHaveLength(1);
      return within(region).queryByText(/^(Met|Missed)$/)?.textContent ?? null;
    });
    expect(verdicts).toEqual(["Missed", null, "Missed", null, "Met", "Missed"]);
  });
});

describe("Delivery's display", () => {
  const crew = {
    created_at: range.from,
    created_by: { id: "octocat", kind: "user" as const },
    updated_by: { id: "octocat", kind: "user" as const },
    id: "g1",
    name: "Crew",
    sessions: ["s1"],
    updated_at: range.from,
  };
  /** The busy window, its merges by two authors and two parent agents, counted by the server. */
  const shown: DeliveryTimelineWithMeasures = {
    ...busy,
    color_counts: {
      author: { ana: 2, bo: 1 },
      component: {},
      parent_agent: { "group:g1": 1, s8: 1, s9: 1 },
      priority: {},
      repo: { api: 2, web: 1 },
    },
    prs: [
      pr(1, "api", {
        deployed_at: "2026-11-01T10:00:00Z",
        deployed_status: "deployed",
        parent_agent: "s9",
      }),
      pr(2, "web", { author: "bo", parent_agent: "group:g1" }),
      pr(3, "api", { merged_at: "2026-11-02T08:00:00Z", parent_agent: "s8", rework: true }),
    ],
    session_groups: [crew],
  };
  const param = (name: string) => new URLSearchParams(searchNow() ?? "").getAll(name);
  /** What the merges' key names, each with its swatch's colour; Other's names, which show on
   *  hover, are left out. */
  const key = () =>
    [...document.querySelectorAll('[data-slot="delivery-merge-key"] > span')].map((entry) => {
      const tone = entry.matches('[data-slot="delivery-merge-key-other"]')
        ? entry.firstElementChild
        : entry;
      const shown = [...(tone?.childNodes ?? [])].filter(
        (node) => !(node instanceof Element && node.classList.contains("sr-only"))
      );
      return [
        shown.map((node) => node.textContent).join(""),
        tone?.firstElementChild?.className.match(/bg-[a-z0-9-]+/)?.[0],
      ];
    });
  /** Each day's merges on the timeline, by pull request, each with its mark's colour. */
  const marks = (name: string) =>
    columnsOf(name).map((day) =>
      [...day.querySelectorAll('[data-slot="merge-mark"]')].map((mark) => [
        mark.getAttribute("data-pr"),
        mark.getAttribute("class")?.match(/fill-[a-z0-9-]+/)?.[0],
      ])
    );
  /** Each merge row's number with its dot's colour, newest first. */
  const dots = () =>
    within(screen.getByRole("region", { name: "Merges" }))
      .getAllByRole("button")
      .map((row) => [
        row.textContent?.match(/#\d+/)?.[0],
        row
          .closest(".group\\/list-row")
          ?.querySelector(".rounded-full")
          ?.className.match(/bg-[a-z0-9-]+/)?.[0],
      ]);

  test("DLV-31 the Display menu writes the colour, the lanes and the chosen agents, and keeps the window and the filters", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    renderApp(
      <>
        <DeliveryPage />
        <Address />
      </>,
      { client, path: "/delivery?window=7d&repo=api" }
    );
    live.answer(await live.subscription("timeline"), shown);
    await screen.findByRole("region", { name: "Source freshness" });
    try {
      const display = () => userEvent.click(screen.getByRole("button", { name: "Display" }));
      await display();
      await userEvent.click(await screen.findByRole("menuitemradio", { name: "Parent agent" }));
      expect(param("colorBy")).toEqual(["parentAgent"]);
      await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "Swimlanes" }));
      expect(param("lanes")).toEqual(["1"]);
      // The page draws what the address names: a lane a parent agent.
      expect(
        screen
          .getAllByRole("img", { name: /^Merges of .*, each day$/ })
          .map((lane) => lane.getAttribute("aria-label"))
      ).toEqual(["Merges of s9, each day", "Merges of Crew, each day", "Merges of s8, each day"]);
      await userEvent.click(screen.getByRole("menuitem", { name: /^Own colour and lane/ }));
      const values = await screen.findAllByRole("menuitemcheckbox", { name: /^Crew|^s9/ });
      expect(values.map((value) => value.textContent)).toEqual(["Crew1", "s91"]);
      await userEvent.click(values[0] as HTMLElement);
      expect(param("agents")).toEqual(["group:g1"]);
      expect(param("window")).toEqual(["7d"]);
      expect(param("repo")).toEqual(["api"]);
      await userEvent.keyboard("{Escape}");
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      // A filter keeps the display.
      await userEvent.click(screen.getByRole("button", { name: /^Remove the filter Repository/ }));
      expect(param("repo")).toEqual([]);
      expect(param("colorBy")).toEqual(["parentAgent"]);
      expect(param("lanes")).toEqual(["1"]);
      expect(param("agents")).toEqual(["group:g1"]);
      // Repository is the default, which the address does not name, nor lanes once off.
      await display();
      await userEvent.click(await screen.findByRole("menuitemradio", { name: "Repository" }));
      await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "Swimlanes" }));
      expect(param("colorBy")).toEqual([]);
      expect(param("lanes")).toEqual([]);
    } finally {
      live.stop();
    }
  });

  test("DLV-32 each merge takes its value's colour, busiest first, under a key that names each", () => {
    renderApp(<DeliveryBody data={shown} display={deliveryDisplay("colorBy=author")} />);
    expect(key()).toEqual([
      ["ana", "bg-chart-1"],
      ["bo", "bg-chart-2"],
    ]);
    expect(dots()).toEqual([
      ["#3", "bg-chart-1"],
      ["#1", "bg-chart-1"],
      ["#2", "bg-chart-2"],
    ]);
  });

  test("DLV-32 a placeholder value is faint, as no value of its own", () => {
    renderApp(<DeliveryBody data={shown} display={deliveryDisplay("colorBy=priority")} />);
    expect(key()).toEqual([["No issue", "bg-faint-foreground"]]);
  });

  test("DLV-33 coloured by parent agent, the chosen ones take the colours and the rest share Other", () => {
    renderApp(
      <DeliveryBody data={shown} display={deliveryDisplay("colorBy=parentAgent&agents=group:g1")} />
    );
    expect(key()).toEqual([
      ["Crew", "bg-chart-1"],
      ["Other", "bg-muted-foreground"],
    ]);
    expect(dots().map(([, dot]) => dot)).toEqual([
      "bg-muted-foreground",
      "bg-muted-foreground",
      "bg-chart-1",
    ]);
  });

  test("DLV-34 with swimlanes, the days split the merges into one lane a value, and what waits takes its own", () => {
    renderApp(<DeliveryBody data={shown} display={deliveryDisplay("lanes=1")} />);
    expect(screen.queryByRole("img", { name: /^Merges and pull requests waiting/ })).toBeNull();
    expect(pointsOf("Merges of api, each day")).toEqual([
      "Nov 1: api, 1 merged",
      "Nov 2: api, 1 merged (so far)",
    ]);
    expect(pointsOf("Merges of web, each day")).toEqual([
      "Nov 1: web, 1 merged",
      "Nov 2: web, 0 merged (so far)",
    ]);
    expect(pointsOf("Pull requests waiting for production, each day")).toEqual([
      "Nov 1: 1 waiting for production at the day's end",
      "Nov 2: 2 waiting for production at the day's end (so far)",
    ]);
    // What waits is drawn in the waiting tone the one key line names, not in the deploys' tone.
    const waiting = screen.getByRole("img", {
      name: "Pull requests waiting for production, each day",
    });
    expect(waiting.querySelectorAll(".fill-track").length).toBeGreaterThan(0);
    expect(waiting.querySelector(".fill-faint-foreground")).toBeNull();
    expect(document.querySelector('[data-slot="delivery-timeline-key"]')?.textContent).toContain(
      "Waiting for production"
    );
    // The lane's name and the key both name api, each with its colour.
    const lanes = within(screen.getByRole("region", { name: "Deploys and merges" }));
    const named = lanes.getAllByText("api");
    expect(named).toHaveLength(2);
    for (const name of named) expect(name.firstElementChild?.className).toContain("bg-chart-1");
    expect(marks("Merges of api, each day")).toEqual([
      [["api#1", "fill-chart-1"]],
      [["api#3", "fill-chart-1"]],
    ]);
  });

  test("DLV-48 the timeline marks each merge in its value's colour, the day's colours in the key's order", () => {
    // bo's merge comes first on Nov 1, but ana's colour comes first in the key.
    const early = {
      ...shown,
      prs: (shown.prs ?? []).map((one) =>
        one.number === 2 ? { ...one, merged_at: "2026-11-01T08:00:00Z" } : one
      ),
    };
    renderApp(<DeliveryBody data={early} display={deliveryDisplay("colorBy=author")} />);
    expect(marks("Merges and pull requests waiting for production, each day")).toEqual([
      [
        ["api#1", "fill-chart-1"],
        ["web#2", "fill-chart-2"],
      ],
      [["api#3", "fill-chart-1"]],
    ]);
    // The key sits with the timeline it names, not again over the rows.
    const timeline = screen.getByRole("region", { name: "Deploys and merges" });
    expect(timeline.querySelector('[data-slot="delivery-merge-key"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-slot="delivery-merge-key"]')).toHaveLength(1);
  });

  test("DLV-48 coloured by parent agent with one chosen, the rest of a day's merges are Other's colour after it", () => {
    renderApp(
      <DeliveryBody data={shown} display={deliveryDisplay("colorBy=parentAgent&agents=s8")} />
    );
    expect(marks("Merges and pull requests waiting for production, each day")).toEqual([
      [
        ["api#1", "fill-muted-foreground"],
        ["web#2", "fill-muted-foreground"],
      ],
      [["api#3", "fill-chart-1"]],
    ]);
  });

  test("DLV-33 the key's Other names the values it holds on hover, and to a screen reader", async () => {
    renderApp(
      <DeliveryBody data={shown} display={deliveryDisplay("colorBy=parentAgent&agents=group:g1")} />
    );
    const other = document.querySelector('[data-slot="delivery-merge-key-other"]');
    expect(other).not.toBeNull();
    if (!(other instanceof HTMLElement)) return;
    expect(other.textContent).toBe("Other: s9, s8");
    // The keyboard's focus opens it at once, as a hover does after its delay.
    for (let step = 0; step < 40 && document.activeElement !== other; step += 1) {
      await userEvent.tab();
    }
    expect(document.activeElement).toBe(other);
    expect(await screen.findByText("s9, s8")).toBeDefined();
  });
});

describe("Delivery's list and details", () => {
  /** The busy window, its first merge on an issue with a component, a session and a size. */
  const detailed: DeliveryTimelineWithMeasures = {
    ...busy,
    components: { "core/pdf": { parent: null, title: "PDF export" } },
    prs: [
      pr(1, "api", {
        additions: 12,
        components: ["core/pdf"],
        deletions: 3,
        deploy_run: 10,
        deployed_at: "2026-11-01T10:00:00Z",
        deployed_status: "deployed",
        issue: "ACME-7",
        issue_title: "Fix the export",
        merged_at: "2026-11-01T09:00:00Z",
        priority: "P1",
        sessions: ["s1"],
      }),
      pr(2, "web", { merged_at: "2026-11-01T09:30:00Z", partial: true }),
      pr(3, "api", {
        merged_at: "2026-11-02T08:00:00Z",
        rework: true,
        unfetchable_reason: "repository archived",
      }),
    ],
    session_titles: { s1: "Export fixer" },
  };
  /** The list's rows, each by its PR label. */
  const listed = () =>
    within(screen.getByRole("table", { name: "Merges" }))
      .getAllByRole("link")
      .map((link) => link.textContent);
  /** A section's row that names `text`, a run's or a merge's. */
  const rowOf = (section: string, text: RegExp) => {
    const row = within(screen.getByRole("region", { name: section }))
      .getAllByRole("button")
      .find((button) => text.test(button.textContent ?? ""));
    if (row === undefined) throw new Error(`no row ${text} under ${section}`);
    return row;
  };
  const mergeRow = (number: number) => rowOf("Merges", new RegExp(`#${number}(?!\\d)`));
  const runRow = (number: number) => rowOf("Runs", new RegExp(`Run #${number}(?!\\d)`));
  /** The details, open, and what they are of. */
  const details = async (of: string | RegExp) => {
    const sheet = await screen.findByRole("dialog", { name: "Details" });
    if (typeof of === "string") expect(sheet.textContent).toContain(of);
    else expect(sheet.textContent).toMatch(of);
    return sheet;
  };
  /** A window of `count` merges, a minute apart, the newest last. */
  const many = (count: number): DeliveryTimelineWithMeasures => ({
    ...detailed,
    prs: Array.from({ length: count }, (_, at) =>
      pr(at + 1, "api", {
        merged_at: new Date(Date.parse("2026-11-01T09:00:00Z") + at * 60_000).toISOString(),
      })
    ),
  });
  const facts = (sheet: HTMLElement) =>
    [...sheet.querySelectorAll('[data-slot="fact"]')].map((fact) => [
      fact.querySelector("dt")?.textContent,
      fact.querySelector("dd")?.textContent,
    ]);

  test("DLV-38 the list view puts a sortable table of the merges where the timeline was", async () => {
    renderApp(<DeliveryBody data={detailed} display={deliveryDisplay("mode=list")} />);
    expect(screen.queryByRole("region", { name: "Deploys and merges" })).toBeNull();
    expect(listed()).toEqual(["api#3", "web#2", "api#1"]);
    const merged = screen.getByRole("columnheader", { name: /^Merged/ });
    expect(merged.getAttribute("aria-sort")).toBe("descending");
    await userEvent.click(within(merged).getByRole("button"));
    expect(merged.getAttribute("aria-sort")).toBe("ascending");
    expect(listed()).toEqual(["api#1", "web#2", "api#3"]);
    const size = screen.getByRole("columnheader", { name: /^Size/ });
    await userEvent.click(within(size).getByRole("button"));
    expect(size.getAttribute("aria-sort")).toBe("ascending");
    expect(merged.getAttribute("aria-sort")).toBeNull();
    // Only the first merge has a size; the rest sort after it.
    expect(listed()[0]).toBe("api#1");
  });

  test("DLV-38 the Display menu switches to the list and back, with swimlanes only on the timeline", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    renderApp(
      <>
        <DeliveryPage />
        <Address />
      </>,
      { client, path: "/delivery" }
    );
    live.answer(await live.subscription("timeline"), detailed);
    await screen.findByRole("region", { name: "Source freshness" });
    try {
      await userEvent.click(screen.getByRole("button", { name: "Display" }));
      await userEvent.click(await screen.findByRole("menuitemradio", { name: "List" }));
      expect(new URLSearchParams(searchNow() ?? "").getAll("mode")).toEqual(["list"]);
      expect(screen.queryByRole("menuitemcheckbox", { name: "Swimlanes" })).toBeNull();
      expect(screen.getByRole("table", { name: "Merges" })).toBeDefined();
      await userEvent.click(screen.getByRole("menuitemradio", { name: "Timeline" }));
      expect(new URLSearchParams(searchNow() ?? "").getAll("mode")).toEqual([]);
      expect(screen.getByRole("menuitemcheckbox", { name: "Swimlanes" })).toBeDefined();
    } finally {
      live.stop();
    }
  });

  test("DLV-39 a merge's detail says what upstream's drill-down said of it, and links to it", async () => {
    renderApp(<DeliveryBody data={detailed} />);
    await userEvent.click(mergeRow(1));
    const sheet = await details("Pull request api#1");
    expect(sheet.textContent).toContain("Change 1");
    expect(
      within(sheet).getByRole("link", { name: "Open pull request" }).getAttribute("href")
    ).toBe("https://code.example.com/api/pull/1");
    const [author, issue, ...rest] = facts(sheet);
    expect(author).toEqual(["Author", "ana"]);
    expect(issue?.[0]).toBe("Dispatch issue");
    expect(issue?.[1]).toContain("ACME-7");
    expect(issue?.[1]).toContain("Fix the export");
    expect(
      rest.map(([label, value]) =>
        label === "Merged" || label === "Deployed" ? [label] : [label, value]
      )
    ).toEqual([
      ["Priority", "P1"],
      ["Components", "PDF export"],
      ["Parent agent", "No session"],
      ["Sessions", expect.stringContaining("Export fixer")],
      ["Merged"],
      ["Deployed"],
      ["Lead time, merge \u2192 production", "1.0 h"],
    ]);
    await userEvent.click(within(sheet).getByRole("button", { name: "Close details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("DLV-39 a merge still completing, or one GitHub can no longer give, says so", async () => {
    renderApp(<DeliveryBody data={detailed} />);
    await userEvent.click(mergeRow(2));
    let sheet = await details("Pull request web#2");
    expect(sheet.textContent).toContain("Still completing");
    expect(facts(sheet).at(-1)).toEqual(["Lead time, merge \u2192 production", "Not yet deployed"]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(mergeRow(3));
    sheet = await details("Pull request api#3");
    expect(sheet.textContent).toContain("GitHub can no longer give it: repository archived");
    expect(within(sheet).getByText("Rework")).toBeDefined();
  });

  test("DLV-41 the details are a dialog: focus moves into it, Escape closes it and focus returns to the row", async () => {
    const user = userEvent.setup();
    renderApp(<DeliveryBody data={detailed} />);
    const opener = mergeRow(1);
    opener.focus();
    await user.keyboard("{Enter}");
    const sheet = await details("Pull request api#1");
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
    // The open merge's row is marked as the one the details show.
    expect(opener.closest('[data-slot="list-row"]')?.getAttribute("aria-current")).toBe("true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  test("DLV-41 in the list, Escape gives the focus back to the row that opened the details", async () => {
    const user = userEvent.setup();
    renderApp(<DeliveryBody data={detailed} display={deliveryDisplay("mode=list")} />);
    const [, first] = within(screen.getByRole("table", { name: "Merges" })).getAllByRole("row");
    if (first === undefined) throw new Error("no row");
    first.focus();
    await user.keyboard("{Enter}");
    await details("Pull request api#3");
    expect(first.getAttribute("aria-selected")).toBe("true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(first));
  });

  test("DLV-36 the list draws only the rows in view, and counts them all", () => {
    renderApp(<DeliveryBody data={many(200)} display={deliveryDisplay("mode=list")} />);
    const table = screen.getByRole("table", { name: "Merges" });
    expect(table.getAttribute("aria-rowcount")).toBe("201");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.length).toBeLessThan(80);
    expect(rows[0]?.getAttribute("aria-rowindex")).toBe("2");
    expect(listed()[0]).toBe("api#200");
  });

  test("DLV-36 the rows are one tab stop: the arrows, Home and End move between them, and Enter opens one", async () => {
    const user = userEvent.setup();
    renderApp(<DeliveryBody data={many(200)} display={deliveryDisplay("mode=list")} />);
    const table = screen.getByRole("table", { name: "Merges" });
    const stops = () =>
      within(table)
        .getAllByRole("row")
        .filter((row) => row.tabIndex === 0)
        .map((row) => row.getAttribute("aria-rowindex"));
    expect(stops()).toEqual(["2"]);
    const focused = () => document.activeElement?.getAttribute("aria-rowindex");
    within(table).getAllByRole("row")[1]?.focus();
    await user.keyboard("{ArrowDown}");
    await waitFor(() => expect(focused()).toBe("3"));
    expect(stops()).toEqual(["3"]);
    await user.keyboard("{ArrowUp}");
    await waitFor(() => expect(focused()).toBe("2"));
    // End draws the last row, which was not drawn, and moves the focus to it.
    expect(table.querySelector('[aria-rowindex="201"]')).toBeNull();
    await user.keyboard("{End}");
    await waitFor(() => expect(focused()).toBe("201"));
    expect(document.activeElement?.textContent).toContain("api#1");
    await user.keyboard("{Home}");
    await waitFor(() => expect(focused()).toBe("2"));
    await user.keyboard("{ArrowDown}{Enter}");
    await details("Pull request api#199");
  });

  test("DLV-42 a line beside Merges counts the pull requests the filters and window hold", () => {
    const { unmount } = renderApp(<DeliveryBody data={detailed} />);
    expect(screen.getByText("3 pull requests in the filters and window")).toBeDefined();
    unmount();
    renderApp(
      <DeliveryBody
        data={{ ...detailed, prs: (detailed.prs ?? []).slice(0, 1) }}
        display={deliveryDisplay("mode=list")}
      />
    );
    expect(screen.getByText("1 pull request in the filters and window")).toBeDefined();
  });

  test("DLV-40 a deploy's detail lists what it shipped and each job with how long it took", async () => {
    const read = spyOn(api, "getDeliveryRun").mockResolvedValue({
      id: 10,
      url: "https://code.example.com/runs/10",
      jobs: [
        {
          completed_at: "2026-11-01T09:31:30Z",
          conclusion: "success",
          name: "build",
          started_at: "2026-11-01T09:30:00Z",
        },
        {
          completed_at: null,
          conclusion: null,
          name: "production",
          started_at: "2026-11-01T09:32:00Z",
        },
      ],
    });
    try {
      renderApp(<DeliveryBody data={detailed} />);
      await userEvent.click(runRow(10));
      const sheet = await details("Deploy: run #10");
      expect(within(sheet).getByRole("link", { name: "Open run" }).getAttribute("href")).toBe(
        "https://ci.example.com/runs/10"
      );
      expect(sheet.textContent).toContain("Pull requests shipped (1)");
      expect(sheet.textContent).toContain("api#1 \u2014 Change 1");
      const rows = await within(sheet).findAllByRole("row");
      expect(rows.map((row) => row.textContent)).toEqual([
        "JobResultTook",
        "buildsuccess90 s",
        "productionrunning",
      ]);
      expect(read).toHaveBeenCalledWith(10);
    } finally {
      read.mockRestore();
    }
  });

  test("DLV-40 a failed run's detail names the jobs that failed, then all its jobs, and says when they cannot be read", async () => {
    const read = spyOn(api, "getDeliveryRun").mockRejectedValue(new Error("down"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    try {
      renderApp(<DeliveryBody data={detailed} />, { client });
      await userEvent.click(runRow(11));
      const sheet = await details("Pipeline failure: run #11");
      expect(sheet.textContent).toContain("Failed jobs");
      expect(sheet.textContent).toMatch(/tests at /);
      expect(sheet.textContent).toContain("All jobs");
      await within(sheet).findByText("The run's jobs could not be read.");
    } finally {
      read.mockRestore();
    }
  });

  test("DLV-40 a run production refused, with no job failed, says the production job failed", async () => {
    const read = spyOn(api, "getDeliveryRun").mockRejectedValue(new Error("down"));
    try {
      const refused = run(12, "2026-11-01T12:00:00Z", {
        conclusion: "failure",
        production: { completed_at: "2026-11-01T12:20:00Z", conclusion: "failure" },
      });
      renderApp(<DeliveryBody data={{ ...detailed, runs: [refused] }} />);
      await userEvent.click(runRow(12));
      const sheet = await details("Pipeline failure: run #12");
      expect(sheet.textContent).toMatch(/The production job at /);
    } finally {
      read.mockRestore();
    }
  });

  test("DLV-40 in the list, a deployed merge's state opens the run that shipped it", async () => {
    const read = spyOn(api, "getDeliveryRun").mockResolvedValue({
      id: 10,
      jobs: [],
      url: "https://code.example.com/runs/10",
    });
    try {
      renderApp(<DeliveryBody data={detailed} display={deliveryDisplay("mode=list")} />);
      await userEvent.click(screen.getByRole("button", { name: "Open deploy run #10" }));
      await details("Deploy: run #10");
    } finally {
      read.mockRestore();
    }
  });
});

describe("Delivery's filters", () => {
  /** A window whose pull requests the server counted under three facets. */
  const counted: DeliveryTimelineWithMeasures = {
    ...quiet,
    facet_counts: {
      parent_agent: { "group:g1": 2 },
      repo: { "acme/gadgets": 1, "acme/widgets": 3 },
      rework: { rework: 1, value: 3 },
    },
    session_groups: [
      {
        created_at: range.from,
        created_by: { id: "octocat", kind: "user" },
        updated_by: { id: "octocat", kind: "user" },
        id: "g1",
        name: "Crew",
        sessions: ["s1"],
        updated_at: range.from,
      },
    ],
  };
  const param = (name: string) => new URLSearchParams(searchNow() ?? "").getAll(name);

  /** Draws Delivery at `path`, answered with `body`, beside the address. */
  async function draw(path: string, body = counted) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    renderApp(
      <>
        <DeliveryPage />
        <Address />
      </>,
      { client, path }
    );
    live.answer(await live.subscription("timeline"), body);
    await screen.findByRole("region", { name: "Source freshness" });
    return live;
  }
  async function openField(name: string) {
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await screen.findByRole("menu");
    await userEvent.click(screen.getByRole("menuitem", { name }));
    return screen.findAllByRole("menuitemcheckbox");
  }
  const named = (items: readonly HTMLElement[], label: string) =>
    items.find((entry) => entry.textContent?.startsWith(label)) as HTMLElement;

  test("DLV-14 the search box writes `q`, and Dispatch is asked for the text once the typing rests", async () => {
    const live = await draw("/delivery");
    try {
      const box = screen.getByRole("searchbox", { name: "Search pull requests" });
      await userEvent.type(box, "fix");
      expect(param("q")).toEqual(["fix"]);
      await waitFor(() => expect(live.timelineQuery()).toBe("q=fix"));
      // A search of spaces writes no `q` and asks for every pull request.
      await userEvent.clear(box);
      await userEvent.type(box, "  ");
      expect(param("q")).toEqual([]);
      await waitFor(() => expect(live.timelineQuery()).toBe(""));
    } finally {
      live.stop();
    }
  });

  test("DLV-15 the Filter menu lists the facets the window has values for, each value with its count", async () => {
    const live = await draw("/delivery");
    try {
      await userEvent.click(screen.getByRole("button", { name: "Filter" }));
      await screen.findByRole("menu");
      expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
        "Rework",
        "Deployed",
        "Repository",
        "Parent agent",
        "Edit session groups…",
      ]);
      await userEvent.click(screen.getByRole("menuitem", { name: "Repository" }));
      const repos = await screen.findAllByRole("menuitemcheckbox");
      expect(repos.map((entry) => entry.textContent)).toEqual(["acme/widgets3", "acme/gadgets1"]);
    } finally {
      live.stop();
    }
  });

  test("DLV-16 a tick writes the facet's key once for each value, and Dispatch reads it under its own name", async () => {
    const live = await draw("/delivery");
    try {
      await userEvent.click(named(await openField("Repository"), "acme/widgets"));
      // The menu stays open for the next value.
      await userEvent.click(named(await screen.findAllByRole("menuitemcheckbox"), "acme/gadgets"));
      expect(param("repo")).toEqual(["acme/widgets", "acme/gadgets"]);
      await waitFor(() =>
        expect(live.timelineQuery()).toBe("repo=acme%2Fwidgets&repo=acme%2Fgadgets")
      );
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      const crew = named(await openField("Parent agent"), "Crew");
      await userEvent.click(crew);
      expect(param("parentAgent")).toEqual(["group:g1"]);
      await waitFor(() => expect(live.timelineQuery()).toContain("parent_agent=group%3Ag1"));
    } finally {
      live.stop();
    }
  });

  test("DLV-18 each picked facet is a chip under the header, in words, and its \u00d7 removes it", async () => {
    const live = await draw(
      "/delivery?repo=acme%2Fwidgets&repo=acme%2Fgadgets&parentAgent=group%3Ag1"
    );
    try {
      expect(
        screen.getByRole("button", { name: "Remove the filter Parent agent is Crew" })
      ).toBeDefined();
      await userEvent.click(
        screen.getByRole("button", {
          name: "Remove the filter Repository is any of acme/widgets, acme/gadgets",
        })
      );
      expect(param("repo")).toEqual([]);
      expect(param("parentAgent")).toEqual(["group:g1"]);
    } finally {
      live.stop();
    }
  });

  test("DLV-19 a window kept beside the filters: a preset keeps the facets, and a tick keeps the window", async () => {
    const live = await draw("/delivery?window=7d&rework=rework");
    try {
      await userEvent.click(named(await openField("Repository"), "acme/widgets"));
      expect(param("window")).toEqual(["7d"]);
      expect(param("rework")).toEqual(["rework"]);
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      await userEvent.click(screen.getByRole("button", { name: /^Window:/ }));
      await userEvent.click(await screen.findByRole("menuitemradio", { name: "Last 28 days" }));
      expect(param("window")).toEqual([]);
      expect(param("rework")).toEqual(["rework"]);
      expect(param("repo")).toEqual(["acme/widgets"]);
    } finally {
      live.stop();
    }
  });

  test("DLV-20 the Filter menu opens the session groups under its facets, and the sheet closes", async () => {
    const live = await draw("/delivery");
    try {
      await userEvent.click(screen.getByRole("button", { name: "Filter" }));
      await screen.findByRole("menu");
      await userEvent.click(screen.getByRole("menuitem", { name: "Edit session groups\u2026" }));
      const sheet = await screen.findByRole("dialog", { name: "Session groups" });
      expect(within(sheet).getByRole("group", { name: "Crew" })).toBeDefined();
      await userEvent.click(within(sheet).getByRole("button", { name: "Close session groups" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    } finally {
      live.stop();
    }
  });

  test("a window with merges, none of which match, says the filters left none", async () => {
    const live = await draw("/delivery?q=nothing");
    try {
      expect(screen.getByText("No merge of this window matches the filters.")).toBeDefined();
    } finally {
      live.stop();
    }
  });
});

describe("Delivery's page", () => {
  /** Draws Delivery at `path` beside the address, its socket open and nothing answered. */
  async function open(path: string) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    renderApp(
      <>
        <DeliveryPage />
        <Address />
      </>,
      { client, path }
    );
    return { live, sub: await live.subscription("timeline") };
  }

  test("DLV-43 a window the address cannot read is the 28 days, and its parameters leave the address, the filters kept", async () => {
    for (const path of [
      "/delivery?from=not-a-date&to=also-not&repo=acme%2Fwidgets",
      "/delivery?from=2026-11-01T00%3A00%3A00Z&repo=acme%2Fwidgets",
      "/delivery?window=9d&repo=acme%2Fwidgets",
    ]) {
      const { live, sub } = await open(path);
      try {
        live.answer(sub, quiet);
        await waitFor(() => expect(searchNow()).toBe("?repo=acme%2Fwidgets"));
        expect(screen.getByRole("button", { name: "Window: Last 28 days" })).toBeDefined();
      } finally {
        live.stop();
        cleanup();
      }
    }
  });

  test("DLV-43 a window the address can read stays as it is written", async () => {
    const { live, sub } = await open("/delivery?window=7d");
    try {
      live.answer(sub, quiet);
      await screen.findByRole("region", { name: "Source freshness" });
      expect(searchNow()).toBe("?window=7d");
    } finally {
      live.stop();
    }
  });

  test("DLV-44 the page names the days Dispatch resolved the window to, and when it answered", async () => {
    const { live, sub } = await open("/delivery?window=7d");
    try {
      live.answer(sub, {
        ...quiet,
        window: { from: "2026-10-05T12:00:00Z", to: "2026-10-12T12:00:00Z" },
      });
      const days = await waitFor(() => {
        const line = document.querySelector('[data-slot="delivery-window-days"]');
        expect(line).not.toBeNull();
        return line?.textContent ?? "";
      });
      expect(days).toStartWith("Oct 5 \u2013 Oct 12 \u00b7 Answered ");
      expect(days).not.toContain("1970");
    } finally {
      live.stop();
    }
  });

  test("DLV-44 below 768 px the window is its glyph, named by its days, and the line under the header shows them", async () => {
    setWidth(390);
    const { live, sub } = await open("/delivery?window=7d");
    try {
      live.answer(sub, {
        ...quiet,
        window: { from: "2026-10-05T12:00:00Z", to: "2026-10-12T12:00:00Z" },
      });
      await waitFor(() =>
        expect(
          document.querySelector('[data-slot="delivery-window-days"]')?.textContent
        ).toStartWith("Oct 5 \u2013 Oct 12 \u00b7 Answered ")
      );
      const trigger = screen.getByRole("button", { name: "Window: Last 7 days" });
      expect(trigger.getAttribute("data-size")).toBe("icon-sm");
      // A ghost glyph button, as the header's other glyph buttons are.
      expect(trigger.getAttribute("data-variant")).toBe("ghost");
      const shown = trigger.cloneNode(true) as HTMLElement;
      for (const hidden of shown.querySelectorAll(".sr-only")) hidden.remove();
      expect(shown.textContent).toBe("");
    } finally {
      live.stop();
    }
  });

  test("DLV-29 the fold stays open while another window is read, and once it arrives", async () => {
    const { live, sub } = await open("/delivery?window=7d");
    try {
      live.answer(sub, busy);
      const fold = () => screen.getByRole("button", { name: "Definitions & alternatives" });
      await screen.findByRole("region", { name: "Source freshness" });
      await userEvent.click(fold());
      expect(fold().getAttribute("aria-expanded")).toBe("true");
      // A day's column sets another window. The last answer stays while it is read, as upstream's
      // does, so the fold is never redrawn closed.
      fireEvent.click(
        columnsOf("Deploys and failed runs, each day")[1]?.firstElementChild ?? document.body
      );
      const next = await waitFor(async () => {
        const again = await live.subscription("timeline");
        expect(again).not.toBe(sub);
        return again;
      });
      expect(screen.queryByRole("status", { name: "Loading the delivery timeline" })).toBeNull();
      expect(fold().getAttribute("aria-expanded")).toBe("true");
      live.answer(next, quiet);
      await waitFor(() =>
        expect(screen.queryByText("No deploy ran in this window.")).not.toBeNull()
      );
      expect(fold().getAttribute("aria-expanded")).toBe("true");
    } finally {
      live.stop();
    }
  });

  test("DLV-46 while the timeline is out the page holds the six cards' frames, and nothing else", async () => {
    const { live } = await open("/delivery");
    try {
      const loading = await screen.findByRole("status", { name: "Loading the delivery timeline" });
      expect(loading.querySelectorAll('[data-slot="metric-card-skeleton"]')).toHaveLength(6);
      expect(screen.queryByRole("group", { name: "Delivery measures" })).toBeNull();
      expect(screen.queryByRole("region", { name: "Source freshness" })).toBeNull();
    } finally {
      live.stop();
    }
  });

  test("DLV-47 a refusal keeps the page and offers Retry, not the setup form, and Retry asks again", async () => {
    const { live, sub } = await open("/delivery");
    try {
      live.refuse(sub, "internal", "the store is down");
      await screen.findByText("Could not load the delivery timeline.");
      expect(screen.queryByRole("region", { name: "Set up the delivery timeline" })).toBeNull();
      expect(screen.getByRole("button", { name: "Window: Last 28 days" })).toBeDefined();
      await userEvent.click(screen.getByRole("button", { name: "Retry" }));
      const again = await waitFor(async () => {
        const next = await live.subscription("timeline");
        expect(next).not.toBe(sub);
        return next;
      });
      live.answer(again, quiet);
      expect(await screen.findByRole("region", { name: "Source freshness" })).toBeDefined();
    } finally {
      live.stop();
    }
  });
});

describe("Delivery before it is set up", () => {
  test("DLV-7 the page holds the settings form in the timeline's place, and a save brings the timeline", async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    const read = spyOn(api, "getDeliverySettings").mockResolvedValue(null);
    const put = spyOn(api, "putDeliverySettings").mockResolvedValue(saved);
    try {
      renderApp(<DeliveryPage />, { client, path: "/delivery" });
      const sub = await live.subscription("timeline");
      live.refuse(sub, NOT_CONFIGURED, notConfigured);

      const setUp = await screen.findByRole("region", { name: "Set up the delivery timeline" });
      expect(screen.queryByRole("button", { name: /^Window:/ })).toBeNull();
      // The refusal says no record is stored: the fields are there at once, empty, unread.
      const repository = within(setUp).getByLabelText("Deploy repository") as HTMLInputElement;
      expect(repository.value).toBe("");
      expect(read).not.toHaveBeenCalled();

      fireEvent.change(repository, { target: { value: "acme/widgets" } });
      for (const [label, value] of [
        ["Deploy workflow", ".github/workflows/deploy.yml"],
        ["Production jobs", "widgets-release"],
        ["PR checks workflow", ".github/workflows/pr-checks.yml"],
        ["Population authors", "octocat"],
      ] as const) {
        fireEvent.change(within(setUp).getByLabelText(label), { target: { value } });
      }
      await user.click(within(setUp).getByRole("button", { name: "Save delivery settings" }));
      await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(client.isMutating()).toBe(0));

      // Dispatch answers the same subscription once the settings exist.
      live.answer(sub, quiet);
      expect(await screen.findByRole("region", { name: "Runs" })).toBeTruthy();
      expect(screen.queryByRole("region", { name: "Set up the delivery timeline" })).toBeNull();
      expect(screen.getByRole("button", { name: "Window: Last 28 days" })).toBeTruthy();
      expect(read).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
      put.mockRestore();
      live.stop();
    }
  });

  test("DLV-8 the Pipeline says Delivery is not set up, and links to the page that sets it up", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    try {
      renderApp(<PipelinePage />, { client, path: "/pipeline" });
      live.refuse(await live.subscription("pipeline"), NOT_CONFIGURED, notConfigured);
      expect(await screen.findByText("Delivery is not set up")).toBeTruthy();
      const link = screen.getByRole("link", { name: "Set up the delivery timeline" });
      expect(link.getAttribute("href")).toBe("/delivery");
    } finally {
      live.stop();
    }
  });
});

describe("the sources' freshness on the line under the header", () => {
  /** Sources checked a moment ago, so none is red for its age. */
  const fresh = () => ({
    ...freshness,
    last_event_at: new Date().toISOString(),
    last_reconcile_at: new Date().toISOString(),
  });
  const entry = () =>
    within(screen.getByRole("region", { name: "Source freshness" })).getByRole("button");
  /** Opens the sources from the line's one entry. */
  const openSources = async () => {
    await userEvent.click(entry());
  };
  const source = (name: string) => document.querySelector(`[data-source="${name}"]`);

  test("DLV-11 while the page's socket is open its reconciled and event sources say Live, and Reconnecting in red once it is lost", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    try {
      renderApp(<DeliveryPage />, { client, path: "/delivery" });
      live.answer(await live.subscription("timeline"), { ...quiet, freshness: fresh() });
      const region = await screen.findByRole("region", { name: "Source freshness" });
      // One quiet entry at the end of the days line, and nothing at the panel's foot.
      expect(region.closest('[data-slot="delivery-window-days"]')).not.toBeNull();
      await waitFor(() => expect(entry().textContent).toBe("Sources current"));
      expect(entry().className).not.toContain("text-danger");
      await openSources();
      for (const name of ["prs", "runs", "ci", "events"]) {
        expect(source(name)?.textContent).toMatch(/^(PRs|Deploy runs|PR CI|Events) Live/);
        expect(source(name)?.hasAttribute("data-red")).toBe(false);
      }
      expect(source("dispatch")?.textContent).toBe("Dispatch 0 s ago");
      live.drop();
      await waitFor(() => expect(source("prs")?.textContent).toStartWith("PRs Reconnecting"));
      expect(source("prs")?.hasAttribute("data-red")).toBe(true);
      expect(source("events")?.textContent).toStartWith("Events Reconnecting");
      expect(entry().textContent).toBe("4 sources not current");
      expect(entry().className).toContain("text-danger");
    } finally {
      live.stop();
    }
  });

  test("DLV-10 a source with no check yet is quiet until Dispatch's verdict names it stale", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    try {
      renderApp(<PipelinePage />, { client, path: "/pipeline" });
      live.answer(await live.subscription("pipeline"), { ...idle, freshness });
      await screen.findByRole("region", { name: "Source freshness" });
      await waitFor(() => expect(entry().textContent).toBe("4 sources not checked yet"));
      live.verdict(freshness, ["prs"]);
      await waitFor(() => expect(entry().textContent).toBe("1 source not current"));
      await openSources();
      expect(source("prs")?.getAttribute("data-state")).toBe("stale");
      expect(source("runs")?.getAttribute("data-state")).toBe("unchecked");
    } finally {
      live.stop();
    }
  });

  test("DLV-13 the Pipeline's days line holds the same entry, from its own answer", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const live = fakeDeliveryLive(client);
    try {
      renderApp(<PipelinePage />, { client, path: "/pipeline" });
      live.answer(await live.subscription("pipeline"), {
        ...idle,
        freshness: { ...fresh(), last_error: "GitHub answered 502" },
      });
      const region = await screen.findByRole("region", { name: "Source freshness" });
      expect(region.closest('[data-slot="pipeline-days"]')).not.toBeNull();
      expect(entry().textContent).toBe("3 sources not current");
      await openSources();
      expect(source("ci")?.textContent).toEndWith(": GitHub answered 502");
      expect(source("ci")?.hasAttribute("data-red")).toBe(true);
      expect(source("agents")?.hasAttribute("data-red")).toBe(false);
    } finally {
      live.stop();
    }
  });
});
