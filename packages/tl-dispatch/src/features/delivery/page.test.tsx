import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";

import type { DeliveryTimelineWithMeasures } from "@/data/delivery";
import { renderApp } from "../../../tests/app";
import { DeliveryBody } from "./page";

const spread = { max_minutes: null, median_minutes: null, p90_minutes: null };
const flags = { confirmed: 0, pending: 0, rate: 0, rejected: 0, reverts: 0, total: 0 };
const freshness = {
  last_error: null,
  last_event_at: null,
  last_reconcile_at: null,
  unfetchable_count: 0,
};
const window = { from: "2026-11-01T00:00:00Z", to: "2026-11-02T00:00:00Z" };

/** A window with nothing in it: no merge, no run, no measure. */
const quiet: DeliveryTimelineWithMeasures = {
  color_counts: null,
  components: null,
  facet_counts: null,
  freshness,
  issue_titles: null,
  measures: {
    computed_at: window.to,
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
    window,
  },
  prs: null,
  runs: null,
  session_groups: null,
  session_pr_counts: null,
  session_titles: null,
  waiting: null,
  window,
};

describe("Delivery", () => {
  test("a window with no merge and no run draws no timeline, not an empty chart", () => {
    renderApp(<DeliveryBody data={quiet} />);
    expect(screen.queryByRole("heading", { name: "Deploys and merges" })).toBeNull();
    expect(screen.getByText("Nothing merged in this window.")).toBeTruthy();
  });

  test("no part of the page shrinks to fit its scrolling column, so the timeline keeps its height", () => {
    renderApp(<DeliveryBody data={quiet} />);
    const column = screen.getByRole("group", { name: "Delivery measures" }).parentElement;
    expect(column?.className.split(" ")).toEqual(
      expect.arrayContaining(["overflow-y-auto", "*:shrink-0"])
    );
  });
});
