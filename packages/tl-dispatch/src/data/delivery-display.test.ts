import { describe, expect, test } from "bun:test";

import type { DeliveryPR } from "@/upstream/contract";
import {
  agentOptions,
  deliveryDisplay,
  deliveryDisplaySearch,
  laneMerges,
  mergeColours,
  mergeLanes,
  OTHER_LANE,
  valueNames,
} from "./delivery-display";
import { deliveryFilters } from "./delivery-filters";

const pr = (number: number, overrides: Partial<DeliveryPR> = {}): DeliveryPR => ({
  additions: null,
  author: "ana",
  components: null,
  created_at: null,
  deletions: null,
  deploy_run: null,
  deployed_at: null,
  deployed_status: "waiting",
  first_commit_at: null,
  id: `acme/widgets#${number}`,
  issue: null,
  issue_title: null,
  merged_at: "2026-11-01T09:00:00Z",
  number,
  parent_agent: null,
  partial: false,
  priority: null,
  repo: "acme/widgets",
  rework: false,
  sessions: null,
  title: `Change ${number}`,
  unfetchable_reason: null,
  url: `https://code.example.com/acme/widgets/pull/${number}`,
  ...overrides,
});

const byRepo = deliveryDisplay("");
const none = deliveryFilters("");
const data = { components: null, session_groups: null };

/** Seven repositories, the busiest first: `r1` holds seven merges, `r7` one. */
const sevenRepos = Array.from({ length: 7 }, (_, at) =>
  Array.from({ length: 7 - at }, (_, n) => pr(at * 10 + n, { repo: `acme/r${at + 1}` }))
).flat();

describe("Delivery's display", () => {
  test("DLV-31 the address names the colour, the lanes and the chosen agents as upstream writes them", () => {
    expect(byRepo).toEqual({ agents: [], colorBy: "repo", lanes: false, mode: "timeline" });
    const shown = deliveryDisplay(
      "mode=list&colorBy=parentAgent&lanes=1&agents=a&agents=b&agents=a"
    );
    expect(shown).toEqual({
      agents: ["a", "b"],
      colorBy: "parentAgent",
      lanes: true,
      mode: "list",
    });
    expect(deliveryDisplaySearch(shown)).toEqual({
      agents: ["a", "b"],
      colorBy: "parentAgent",
      lanes: "1",
      mode: "list",
    });
    expect(deliveryDisplaySearch(byRepo)).toEqual({
      agents: [],
      colorBy: undefined,
      lanes: undefined,
      mode: undefined,
    });
    expect(deliveryDisplay("mode=grid").mode).toBe("timeline");
    expect(deliveryDisplay("colorBy=nonsense&lanes=yes").colorBy).toBe("repo");
    expect(deliveryDisplay("lanes=yes").lanes).toBe(false);
  });

  test("DLV-32 a value's colour follows the window's counts, busiest first, placeholders faint and past the colours Other", () => {
    const colour = mergeColours(
      { color_counts: { repo: { a: 1, b: 5, c: 3, __no_issue__: 9 } } },
      byRepo,
      2
    );
    expect(colour("b")).toEqual({ kind: "series", slot: 0 });
    expect(colour("c")).toEqual({ kind: "series", slot: 1 });
    expect(colour("a")).toEqual({ kind: "other" });
    expect(colour("__no_issue__")).toEqual({ kind: "placeholder" });
  });

  test("DLV-33 coloured by parent agent, the chosen values take the colours in the order chosen and the rest share Other", () => {
    const counts = { color_counts: { parent_agent: { a: 9, b: 5, c: 3 } } };
    const chosen = mergeColours(
      counts,
      deliveryDisplay("colorBy=parentAgent&agents=c&agents=b"),
      5
    );
    expect(chosen("c")).toEqual({ kind: "series", slot: 0 });
    expect(chosen("b")).toEqual({ kind: "series", slot: 1 });
    expect(chosen("a")).toEqual({ kind: "other" });
    // Chosen agents mean nothing while the merges are coloured by another facet.
    const repo = mergeColours({ color_counts: { repo: { x: 2 } } }, deliveryDisplay("agents=c"), 5);
    expect(repo("x")).toEqual({ kind: "series", slot: 0 });
  });

  test("DLV-34 the lanes are the busiest values, the rest folded into Other, and placeholders last", () => {
    const lanes = mergeLanes(data, [...sevenRepos, pr(99, { repo: "__no_issue__" })], byRepo, none);
    expect(lanes.map((lane) => [lane.label, lane.count])).toEqual([
      ["r1", 7],
      ["r2", 6],
      ["r3", 5],
      ["r4", 4],
      ["Other", 6],
      ["No issue", 1],
    ]);
  });

  test("DLV-34 a facet filtered by its own values shows exactly those, none folded", () => {
    const lanes = mergeLanes(data, sevenRepos, byRepo, {
      ...none,
      repo: sevenRepos.map((one) => one.repo),
    });
    expect(lanes.map((lane) => lane.label)).toEqual(["r1", "r2", "r3", "r4", "r5", "r6", "r7"]);
  });

  test("DLV-34 priority lanes come in priority order", () => {
    const merges = [
      pr(1, { issue: "ACME-1", priority: "P2" }),
      pr(2, { issue: "ACME-2", priority: "P0" }),
      pr(3, { issue: "ACME-3", priority: "P2" }),
    ];
    const lanes = mergeLanes(data, merges, deliveryDisplay("colorBy=priority"), none);
    expect(lanes.map((lane) => lane.label)).toEqual(["P0", "P2"]);
  });

  test("DLV-35 with agents chosen, each has its lane in the order chosen and every other value shares Other", () => {
    const merges = [
      pr(1, { parent_agent: "a" }),
      pr(2, { parent_agent: "b" }),
      pr(3, { parent_agent: "c" }),
      pr(4, { parent_agent: "c" }),
    ];
    const display = deliveryDisplay("colorBy=parentAgent&agents=b&agents=a");
    const lanes = mergeLanes(data, merges, display, none);
    expect(lanes.map((lane) => [lane.key, lane.count])).toEqual([
      ["b", 1],
      ["a", 1],
      [OTHER_LANE, 2],
    ]);
    const days = [{ day: "2026-10-31" }, { day: "2026-11-01" }];
    const numbers = (merged: readonly DeliveryPR[]) => merged.map((one) => one.number);
    expect(
      [...laneMerges(days, merges, display, lanes)].map(([lane, byDay]) => [
        lane,
        byDay.map(numbers),
      ])
    ).toEqual([
      ["b", [[], [2]]],
      ["a", [[], [1]]],
      [OTHER_LANE, [[], [3, 4]]],
    ]);
  });

  test("DLV-33 the agents offered are the busiest first, in words, placeholders left out and a chosen one the window lacks kept first", () => {
    const options = agentOptions(
      {
        color_counts: { parent_agent: { s1: 1, "group:g1": 4, __no_session__: 9 } },
        session_groups: [
          {
            created_at: "2026-11-01T00:00:00Z",
            created_by: { id: "octocat", kind: "user" },
            updated_by: { id: "octocat", kind: "user" },
            id: "g1",
            name: "Crew",
            sessions: [],
            updated_at: "2026-11-01T00:00:00Z",
          },
        ],
      },
      ["gone"]
    );
    expect(options.map((option) => [option.label, option.count])).toEqual([
      ["gone", 0],
      ["Crew", 4],
      ["s1", 1],
    ]);
  });

  test("DLV-32 every value of the window has its name for the key, none folded", () => {
    const names = valueNames(data, [...sevenRepos, pr(99, { repo: "__no_issue__" })], byRepo);
    expect(names.size).toBe(8);
    expect(names.get("acme/r7")).toBe("r7");
    expect(names.get("__no_issue__")).toBe("No issue");
  });
});
