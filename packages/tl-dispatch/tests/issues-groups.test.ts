import { describe, expect, test } from "bun:test";
import { keepsRow, type PickerFilter, pickerValues } from "@legion/ui/lib/filters";

import type { IssueSummary } from "@/data/issues/fields";
import type { IssuesContext } from "@/data/issues/list";
import type { IssuesGrouping } from "@/features/issues/groups";
import { ISSUES } from "@/features/issues/list";
import { viewAddress as viewAddressOf } from "@/parts/list-page/address";
import type { ListAddress } from "@/parts/list-page/definition";
import { pickerFilters } from "@/parts/list-page/filters";
import { groupsOf, orderedRows } from "@/parts/list-page/groups";
import { issueRow } from "./issues";
import { mount } from "./mount";

const ME_LOGIN = "reader";
const context: IssuesContext = {
  me: ME_LOGIN,
  pinned: new Set(["WEB-2"]),
  projects: undefined,
  projectName: (key: string) => ({ CORE: "Core", WEB: "Web" })[key] ?? key,
};
type Filter = keyof typeof ISSUES.filters;
type Order = keyof typeof ISSUES.orders;
type IssuesAddress = ListAddress<Filter>;
const issuesFilters = (context: IssuesContext) => pickerFilters(ISSUES, context);
const filteredIssues = (
  rows: readonly IssueSummary[],
  address: IssuesAddress,
  filters: readonly PickerFilter<IssuesAddress, IssueSummary, Filter>[]
) => rows.filter((row) => keepsRow(filters, row, address));
const viewAddress = (view: keyof typeof ISSUES.views) => viewAddressOf(ISSUES, view);
const groupIssues = (rows: readonly IssueSummary[], grouping: IssuesGrouping, order: Order) =>
  groupsOf(ISSUES, rows, { grouping, order, context });
const orderIssues = (rows: readonly IssueSummary[], order: Order) =>
  orderedRows(ISSUES, rows, order);
const filters = issuesFilters(context);

const ROWS = [
  issueRow({ key: "CORE-1", status: "triage", priority: 1, resolved_priority: 1 }),
  issueRow({ key: "CORE-2", status: "todo", assignee: ME_LOGIN, labels: ["bug"] }),
  issueRow({ key: "WEB-1", status: "in_progress", assignee: "ada", labels: ["bug", "ui"] }),
  issueRow({ key: "WEB-2", status: "needs_review", resolved_priority: 0, priority_from: "WEB-1" }),
  issueRow({ key: "OPS-1", status: "backlog", assignee: "Reader" }),
];

const keys = (rows: readonly { key: string }[]) => rows.map((row) => row.key);
const shown = (address: IssuesAddress) => keys(filteredIssues(ROWS, address, filters));
const withFilters = (
  chosen: Partial<Record<Filter, readonly string[]>>,
  view = viewAddress("all")
) =>
  filters.reduce((address, filter) => {
    const values = chosen[filter.key];
    return values === undefined ? address : filter.withChosen(address, values);
  }, view);

describe("the Issues page's filters", () => {
  test("R4 a filter's values are alternatives, and a row matches every filter", () => {
    expect(shown(withFilters({ status: ["triage", "todo"] }))).toEqual(["CORE-1", "CORE-2"]);
    expect(shown(withFilters({ status: ["triage", "todo"], project: ["CORE", "WEB"] }))).toEqual([
      "CORE-1",
      "CORE-2",
    ]);
    expect(shown(withFilters({ label: ["ui"] }))).toEqual(["WEB-1"]);
    expect(shown(withFilters({ project: ["WEB"], label: ["bug"] }))).toEqual(["WEB-1"]);
  });

  test("R4 assignee=me is the reader's login, in any case", () => {
    expect(shown(viewAddress("mine"))).toEqual(["CORE-2", "OPS-1"]);
    const other = issuesFilters({ ...context, me: "ada" });
    expect(keys(filteredIssues(ROWS, viewAddress("mine"), other))).toEqual(["WEB-1"]);
    expect(shown(withFilters({ assignee: ["ada", "me"] }))).toEqual(["CORE-2", "WEB-1", "OPS-1"]);
  });

  test("R4 the priority filter matches the priority an issue works at, inherited too", () => {
    expect(shown(withFilters({ priority: ["p0"] }))).toEqual(["WEB-2"]);
    expect(shown(withFilters({ priority: ["none"] }))).toEqual(["CORE-2", "WEB-1", "OPS-1"]);
  });

  test("R4 pinned keeps the reader's pinned issues", () => {
    expect(shown(viewAddress("pinned"))).toEqual(["WEB-2"]);
  });

  test("the picker lists Me first among the assignees, and counts under the other filters", () => {
    const assignee = filters.find((filter) => filter.key === "assignee");
    if (assignee === undefined) throw new Error("no assignee filter");
    const values = pickerValues(filters, assignee, withFilters({ label: ["bug"] }), ROWS);
    expect(values.map((value) => [value.label, value.count])).toEqual([
      ["Me", 1],
      ["ada", 1],
    ]);
  });

  test("a chip names each value, and the pinned chip names the reader's pins", () => {
    const chips = (address: IssuesAddress) =>
      filters.flatMap((filter) => filter.chipValues(address));
    expect(chips(withFilters({ project: ["WEB"], priority: ["p1", "none"] }))).toEqual([
      "Web",
      "P1",
      "No priority",
    ]);
    expect(chips(viewAddress("pinned"))).toEqual(["Pinned by me"]);
    expect(chips(viewAddress("mine"))).toEqual(["Me"]);
  });
});

describe("the Issues page's groups", () => {
  const group = (grouping: Parameters<typeof groupIssues>[1], rows = ROWS) =>
    groupIssues(rows, grouping, "priority").map((each) => [each.label, keys(each.rows)]);

  test("SP8 groups by status group in its order, with no Done group", () => {
    expect(group("status")).toEqual([
      ["Not started", ["CORE-1", "OPS-1"]],
      ["Ready", ["CORE-2"]],
      ["In flight", ["WEB-2", "WEB-1"]],
    ]);
  });

  test("groups by project, named, in key order", () => {
    expect(group("project")).toEqual([
      ["Core", ["CORE-1", "CORE-2"]],
      ["OPS", ["OPS-1"]],
      ["Web", ["WEB-2", "WEB-1"]],
    ]);
  });

  test("groups by priority, P0 first and No priority last", () => {
    expect(group("priority")).toEqual([
      ["P0", ["WEB-2"]],
      ["P1", ["CORE-1"]],
      ["No priority", ["CORE-2", "WEB-1", "OPS-1"]],
    ]);
  });

  test("groups by assignee, the reader named so, No assignee last", () => {
    expect(group("assignee")).toEqual([
      ["ada", ["WEB-1"]],
      ["reader (you)", ["CORE-2", "OPS-1"]],
      ["No assignee", ["WEB-2", "CORE-1"]],
    ]);
  });

  test("LR7 a header's glyph: the first status, the bars but for No priority, the avatar", () => {
    const glyphs = (grouping: Parameters<typeof groupIssues>[1]) =>
      groupIssues(ROWS, grouping, "priority").map((each) => {
        if (each.glyph === undefined) return [each.label, null];
        const drawn = mount(each.glyph).container;
        const name = drawn.querySelector('[role="img"]')?.getAttribute("aria-label");
        return [each.label, name ?? drawn.textContent];
      });
    expect(glyphs("status")).toEqual([
      ["Not started", "Status: Triage"],
      ["Ready", "Status: Todo"],
      ["In flight", "Status: In progress"],
    ]);
    expect(glyphs("priority")).toEqual([
      ["P0", "P0"],
      ["P1", "P1"],
      ["No priority", null],
    ]);
    expect(glyphs("assignee")).toEqual([
      ["ada", "A"],
      ["reader (you)", "R"],
      ["No assignee", null],
    ]);
    expect(glyphs("project").map(([, glyph]) => glyph)).toEqual([null, null, null]);
  });

  test("with no grouping, one group with no header; with no rows, none", () => {
    expect(group("none")).toEqual([[undefined, ["WEB-2", "CORE-1", "CORE-2", "WEB-1", "OPS-1"]]]);
    expect(group("none", [])).toEqual([]);
    expect(group("status", [])).toEqual([]);
  });

  test("R4 orders by priority then the newest update, or by the newest update", () => {
    const rows = [
      issueRow({ key: "A-1", updated_at: "2026-12-01T10:00:00Z" }),
      issueRow({ key: "A-2", updated_at: "2026-12-02T10:00:00Z", priority: 2 }),
      issueRow({ key: "A-3", updated_at: "2026-12-03T10:00:00Z" }),
      issueRow({ key: "A-4", updated_at: "2026-12-01T09:00:00Z", priority: 2 }),
    ];
    expect(keys(orderIssues(rows, "priority"))).toEqual(["A-2", "A-4", "A-3", "A-1"]);
    expect(keys(orderIssues(rows, "updated"))).toEqual(["A-3", "A-2", "A-1", "A-4"]);
  });
});
