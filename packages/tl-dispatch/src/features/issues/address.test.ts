import { describe, expect, test } from "bun:test";

import {
  type IssuesAddress,
  type IssuesSearchKey,
  issuesSearch,
  orderOf,
  readIssuesAddress,
  shownGrouping,
  unknownValues,
  VIEW_DEFAULTS,
  viewAddress,
  viewFiltersShown,
  withViewFilters,
} from "./address";

/** The reader of a search string, as `usePageSearchAll` reads it. */
const searchOf =
  (search: string) =>
  (key: IssuesSearchKey): readonly string[] =>
    new URLSearchParams(search).getAll(key);

const read = (search: string) => readIssuesAddress(searchOf(search));

/** An address written and read back. */
function roundTrip(address: IssuesAddress) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(issuesSearch(address))) {
    if (typeof value === "string") query.set(key, value);
    else for (const each of value ?? []) query.append(key, each);
  }
  return read(query.toString());
}

describe("the Issues page's address", () => {
  test("R6 a bare address names no view, and stands for Assigned to me", () => {
    expect(read("")).toBeUndefined();
    expect(viewAddress("mine")).toEqual({
      view: "mine",
      filters: { project: [], status: [], priority: [], label: [], assignee: ["me"] },
      pinned: false,
      group: undefined,
      order: undefined,
    });
  });

  test("R4 each filter holds every value the address repeats, and a missing view is All issues", () => {
    const address = read("status=todo&project=CORE&status=backlog&assignee=me&pinned=1");
    expect(address?.view).toBe("all");
    expect(address?.filters.status).toEqual(["todo", "backlog"]);
    expect(address?.filters.project).toEqual(["CORE"]);
    expect(address?.filters.assignee).toEqual(["me"]);
    expect(address?.pinned).toBe(true);
  });

  test("R4 an unknown view opens as All issues with the address's filters", () => {
    const address = read("view=saved-7&label=bug");
    expect(address?.view).toBe("all");
    expect(address?.filters.label).toEqual(["bug"]);
  });

  test("R4 the order of the address's parameters does not count", () => {
    expect(read("view=triage&group=priority&status=triage&order=updated")).toEqual(
      read("order=updated&status=triage&view=triage&group=priority")
    );
  });

  test("R4 an address written by the page reads back the same", () => {
    const address: IssuesAddress = {
      view: "triage",
      filters: {
        project: ["CORE", "WEB"],
        status: ["triage"],
        priority: ["p0", "none"],
        label: ["bug"],
        assignee: ["me", "ada"],
      },
      pinned: true,
      group: "assignee",
      order: "updated",
    };
    expect(roundTrip(address)).toEqual(address);
    expect(roundTrip(viewAddress("all"))).toEqual(viewAddress("all"));
  });

  test("R6 a missing display choice takes the view's default", () => {
    expect(shownGrouping(viewAddress("all"))).toBe("status");
    expect(shownGrouping(viewAddress("mine"))).toBe("project");
    expect(shownGrouping(viewAddress("triage"))).toBe("project");
    expect(shownGrouping(viewAddress("pinned"))).toBe("project");
    expect(orderOf(viewAddress("all"))).toBe("priority");
    expect(shownGrouping({ ...viewAddress("all"), group: "none" })).toBe("none");
    expect(orderOf({ ...viewAddress("all"), order: "updated" })).toBe("updated");
  });

  test("R6 each built-in view has its filters", () => {
    expect(VIEW_DEFAULTS.mine.filters).toEqual({ assignee: ["me"] });
    expect(VIEW_DEFAULTS.triage.filters).toEqual({ status: ["triage"] });
    expect(viewAddress("pinned").pinned).toBe(true);
    expect(Object.values(viewAddress("all").filters).flat()).toEqual([]);
  });

  test("ES1 a view showing its own filters, in any order, is not filtered further", () => {
    expect(viewFiltersShown(viewAddress("mine"))).toBe(true);
    const triage = viewAddress("triage");
    expect(viewFiltersShown({ ...triage, group: "none" })).toBe(true);
    expect(viewFiltersShown({ ...triage, filters: { ...triage.filters, label: ["bug"] } })).toBe(
      false
    );
    expect(viewFiltersShown({ ...viewAddress("all"), pinned: true })).toBe(false);
  });

  test("R4.7 Clear filters writes back the view's own filters and keeps the display choices", () => {
    const mine = viewAddress("mine");
    const extra: IssuesAddress = {
      ...mine,
      filters: { ...mine.filters, assignee: ["ada"], label: ["bug"] },
      pinned: true,
      group: "priority",
      order: "updated",
    };
    const cleared = withViewFilters(extra);
    expect(cleared).toEqual({ ...mine, group: "priority", order: "updated" });
    expect(viewFiltersShown(cleared)).toBe(true);
    // All issues has no filter of its own, so clearing leaves none.
    const all = viewAddress("all");
    expect(withViewFilters({ ...all, filters: { ...all.filters, status: ["todo"] } })).toEqual(all);
  });

  test("R11 an unknown status, priority, project, group or order is named", () => {
    const address = read(
      "status=todo&status=parked&priority=p9&project=CORE&project=ZZZ&group=epic&order=age"
    );
    if (address === undefined) throw new Error("no address");
    expect(unknownValues(address, new Map([["CORE", "Core"]]))).toEqual([
      'status "parked"',
      'priority "p9"',
      'project "ZZZ"',
      'group "epic"',
      'order "age"',
    ]);
    // Until the projects are read, no project is unknown.
    expect(unknownValues(address, undefined)).not.toContain('project "ZZZ"');
    // An unknown grouping draws the view's own.
    expect(shownGrouping(address)).toBe("status");
    expect(orderOf(address)).toBe("priority");
  });

  test("control: a view's own address names nothing unknown", () => {
    for (const view of ["all", "mine", "triage", "pinned"] as const) {
      expect(unknownValues(viewAddress(view), new Map())).toEqual([]);
    }
  });
});
