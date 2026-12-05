import { describe, expect, test } from "bun:test";

import { ISSUES } from "@/features/issues/list";
import {
  addressSearch,
  readAddress,
  resolve,
  unknownValues,
  viewAddress,
  viewFiltersShown,
  withViewFilters,
} from "@/parts/list-page/address";
import type { ListAddress } from "@/parts/list-page/definition";

/** The reader of a search string, as `usePageSearchAll` reads it. */
const searchOf =
  (search: string) =>
  (key: string): readonly string[] =>
    new URLSearchParams(search).getAll(key);

const read = (search: string) => readAddress(ISSUES, searchOf(search));
type Filter = keyof typeof ISSUES.filters;
type Address = ListAddress<Filter>;

const view = (name: keyof typeof ISSUES.views) => viewAddress(ISSUES, name);
const grouping = (address: Address) => resolve(ISSUES, address).grouping;
const order = (address: Address) => resolve(ISSUES, address).order;
const ownFilters = (address: Address) =>
  viewFiltersShown(ISSUES, resolve(ISSUES, address).view, address);
const clearFilters = (address: Address) =>
  withViewFilters(ISSUES, resolve(ISSUES, address).view, address);
const withFilters = (
  address: Address,
  filters: Partial<Record<Filter, readonly string[]>>
): Address => ({
  ...address,
  filters: new Map(
    [...address.filters].map(([key, values]) => [key, filters[key] ?? values] as const)
  ),
});
const unknown = (address: Address, projects: ReadonlyMap<string, string> | undefined) =>
  unknownValues(ISSUES, address, {
    me: undefined,
    pinned: undefined,
    projects,
    projectName: (key) => key,
  });

/** An address written and read back. */
function roundTrip(address: Address) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(addressSearch(address))) {
    if (typeof value === "string") query.set(key, value);
    else for (const each of value ?? []) query.append(key, each);
  }
  return read(query.toString());
}

describe("the Issues page's address", () => {
  test("R6 a bare address names no view, and stands for Assigned to me", () => {
    expect(read("")).toBeUndefined();
    const mine = view("mine");
    expect({ ...mine, filters: Object.fromEntries(mine.filters) }).toEqual({
      view: "mine",
      filters: { project: [], status: [], priority: [], label: [], assignee: ["me"], pinned: [] },
      group: undefined,
      order: undefined,
    });
  });

  test("R4 each filter holds every value the address repeats, and a missing view is All issues", () => {
    const address = read("status=todo&project=CORE&status=backlog&assignee=me&pinned=1");
    expect(address?.view).toBe("all");
    expect(address?.filters.get("status")).toEqual(["todo", "backlog"]);
    expect(address?.filters.get("project")).toEqual(["CORE"]);
    expect(address?.filters.get("assignee")).toEqual(["me"]);
    expect(address?.filters.get("pinned")).toEqual(["1"]);
  });

  test("R4 an unknown view opens as All issues with the address's filters, and is named", () => {
    const address = read("view=saved-7&label=bug");
    if (address === undefined) throw new Error("no address");
    expect(resolve(ISSUES, address).view).toBe("all");
    expect(address.filters.get("label")).toEqual(["bug"]);
    expect(unknown(address, undefined)).toEqual(['view "saved-7"']);
  });

  test("R4 the order of the address's parameters does not count", () => {
    expect(read("view=triage&group=priority&status=triage&order=updated")).toEqual(
      read("order=updated&status=triage&view=triage&group=priority")
    );
  });

  test("R4 an address written by the page reads back the same", () => {
    const address: Address = {
      ...withFilters(view("triage"), {
        project: ["CORE", "WEB"],
        status: ["triage"],
        priority: ["p0", "none"],
        label: ["bug"],
        assignee: ["me", "ada"],
        pinned: ["1"],
      }),
      group: "assignee",
      order: "updated",
    };
    expect(roundTrip(address)).toEqual(address);
    expect(roundTrip(view("all"))).toEqual(view("all"));
  });

  test("R6 a missing display choice takes the view's default", () => {
    expect(grouping(view("all"))).toBe("status");
    expect(grouping(view("mine"))).toBe("project");
    expect(grouping(view("triage"))).toBe("project");
    expect(grouping(view("pinned"))).toBe("project");
    expect(order(view("all"))).toBe("priority");
    expect(grouping({ ...view("all"), group: "none" })).toBe("none");
    expect(order({ ...view("all"), order: "updated" })).toBe("updated");
  });

  test("R6 each built-in view has its filters", () => {
    expect(ISSUES.views.mine.filters).toEqual({ assignee: ["me"] });
    expect(ISSUES.views.triage.filters).toEqual({ status: ["triage"] });
    expect(view("pinned").filters.get("pinned")).toEqual(["1"]);
    expect([...view("all").filters.values()].flat()).toEqual([]);
  });

  test("ES1 a view showing its own filters, in any order, is not filtered further", () => {
    expect(ownFilters(view("mine"))).toBe(true);
    const triage = view("triage");
    expect(ownFilters({ ...triage, group: "none" })).toBe(true);
    expect(ownFilters(withFilters(triage, { label: ["bug"] }))).toBe(false);
    expect(ownFilters(withFilters(view("all"), { pinned: ["1"] }))).toBe(false);
  });

  test("R4.7 Clear filters writes back the view's own filters and keeps the display choices", () => {
    const mine = view("mine");
    const extra: Address = {
      ...withFilters(mine, { assignee: ["ada"], label: ["bug"], pinned: ["1"] }),
      group: "priority",
      order: "updated",
    };
    const cleared = clearFilters(extra);
    expect(cleared).toEqual({ ...mine, group: "priority", order: "updated" });
    expect(ownFilters(cleared)).toBe(true);
    // All issues has no filter of its own, so clearing leaves none.
    const all = view("all");
    expect(clearFilters(withFilters(all, { status: ["todo"] }))).toEqual(all);
  });

  test("R11 an unknown status, priority, project, group or order is named", () => {
    const address = read(
      "status=todo&status=parked&priority=p9&project=CORE&project=ZZZ&group=epic&order=age"
    );
    if (address === undefined) throw new Error("no address");
    expect(unknown(address, new Map([["CORE", "Core"]]))).toEqual([
      'project "ZZZ"',
      'status "parked"',
      'priority "p9"',
      'group "epic"',
      'order "age"',
    ]);
    // Until the projects are read, no project is unknown.
    expect(unknown(address, undefined)).not.toContain('project "ZZZ"');
    // An unknown grouping draws the view's own.
    expect(grouping(address)).toBe("status");
    expect(order(address)).toBe("priority");
  });

  test("R11 a pinned value other than the one the page writes is named", () => {
    const address = read("pinned=2");
    if (address === undefined) throw new Error("no address");
    expect(unknown(address, undefined)).toEqual(['pinned "2"']);
  });

  test("control: a view's own address names nothing unknown", () => {
    for (const name of ["all", "mine", "triage", "pinned"] as const) {
      expect(unknown(view(name), new Map())).toEqual([]);
    }
  });
});
