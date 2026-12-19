import { describe, expect, test } from "bun:test";
import { activeFilters, pickerValues, withoutFilters } from "@legion/ui/lib/filters";

import type { InboxRow } from "@/upstream/contract";
import type { InboxListRow } from "@/upstream/logic/inbox";
import { INBOX_ASKS } from "../../../tests/inbox";
import { reader } from "../../../tests/writes";
import { agentFilter, inboxPickerFilters } from "./filters";
import type { InboxListAddress } from "./list";

const BASE = INBOX_ASKS.withOptions;
const row = (id: string, key: string, overrides: Partial<InboxRow>): InboxListRow => ({
  kind: "ask",
  ask: { ...BASE, id, issue: BASE.issue && { ...BASE.issue, key }, issue_key: key, ...overrides },
});
const ROWS = [
  row("web", "WEB-1", { urgency: "high" }),
  row("api-low", "API-2", { urgency: "low" }),
  row("api-high", "API-3", { urgency: "high" }),
];
const at = (address: Partial<InboxListAddress>): InboxListAddress => ({
  group: "needs-you",
  ...address,
});
type Key = "type" | "priority" | "urgency" | "project" | "assignee";
const picker = (people: readonly string[] = []) => inboxPickerFilters(reader.login, people);
const filterOf = (key: Key, people: readonly string[] = []) => {
  const filters = picker(people);
  const filter = filters.find((each) => each.key === key);
  if (filter === undefined) throw new Error(`no ${key} filter`);
  return { filters, filter };
};
const values = (
  key: Key,
  address: Partial<InboxListAddress> = {},
  people: string[] = [],
  rows = ROWS
) => {
  const { filters, filter } = filterOf(key, people);
  return pickerValues(filters, filter, at(address), rows);
};
const counted = (key: Key, address: Partial<InboxListAddress> = {}) =>
  values(key, address).map(({ value, count }) => [value, count]);

describe("the Filter picker's values", () => {
  test("INB-75 each value counts the rows under the other fields' filters, not its own", () => {
    expect(counted("urgency", { filters: { project: ["API"], urgency: ["high"] } })).toEqual([
      ["low", 1],
      ["med", 0],
      ["high", 1],
      ["blocking", 0],
      ["none", 0],
    ]);
    expect(counted("project", { filters: { urgency: ["high"] } })).toEqual([
      ["API", 1],
      ["WEB", 1],
      ["none", 0],
    ]);
  });

  test("INB-76 lists the fixed values in order, the projects sorted then No project, then a value the address holds that no row has", () => {
    expect(values("priority").map(({ label }) => label)).toEqual([
      "P0",
      "P1",
      "P2",
      "P3",
      "No priority",
    ]);
    expect(values("type").map(({ value }) => value)).toEqual([
      "question",
      "decision",
      "approval",
      "comment",
      "message",
      "agent",
    ]);
    expect(values("project", { filters: { project: ["ZED"] } }).map(({ label }) => label)).toEqual([
      "API",
      "WEB",
      "No project",
      "ZED",
    ]);
  });

  test("INB-80 lists Unassigned first, then the people, marks the reader's own, and offers no login that is a reserved word", () => {
    const people = ["someone", reader.login, "unassigned", "everyone"];
    expect(values("assignee", {}, people).map(({ value, label }) => [value, label])).toEqual([
      ["unassigned", "Unassigned"],
      ["someone", "someone"],
      ["reader", "reader (you)"],
    ]);
  });

  test("INB-339 an ask counts under the person Dispatch resolved it to, and under Unassigned with nobody", () => {
    const candidates = [
      row("held", "WEB-4", { waiting_on_person: "someone" }),
      row("nobody", "WEB-5", { waiting_on_person: undefined }),
    ];
    const counts = values("assignee", { assignees: [] }, ["someone"], candidates).map(
      ({ value, count }) => [value, count]
    );
    expect(counts).toEqual([
      ["unassigned", 1],
      ["someone", 1],
    ]);
  });

  test("INB-81 a selected person the people list does not hold is still a value", () => {
    expect(values("assignee", { assignees: ["gone"] }).map(({ value }) => value)).toEqual([
      "unassigned",
      "gone",
    ]);
  });

  test("a field with no value left leaves the address with no filter of its own", () => {
    const address = filterOf("priority").filter.withChosen(
      at({ filters: { priority: ["P1"] } }),
      []
    );
    expect(address.filters).toBeUndefined();
    expect(filterOf("assignee").filter.withChosen(at({}), []).assignees).toEqual([]);
  });
});

describe("the chips", () => {
  const filters = (agentName?: string) => [agentFilter(agentName), ...picker()];
  const active = (address: Partial<InboxListAddress>, agentName?: string) =>
    activeFilters(filters(agentName), at(address));
  const chips = (address: Partial<InboxListAddress>) =>
    active(address, "Builder").map(({ label, values }) => `${label} | ${values.join(", ")}`);

  test("INB-83 a chip shows only for a set filter, and names every value of its field", () => {
    expect(chips({})).toEqual([]);
    expect(chips({ filters: { priority: ["P1", "P2"], type: ["comment", "message"] } })).toEqual([
      "Type | Comment, Message",
      "Priority | P1, P2",
    ]);
    const [chip] = active({ filters: { priority: ["P1"] } });
    expect(chip?.without.filters).toBeUndefined();
  });

  test("INB-79 the assignee chip names who the list is for, and its × gives the reader's own list back", () => {
    expect(chips({ assignees: [] })).toEqual(["Assignee | Everyone"]);
    expect(chips({ assignees: [reader.login] })).toEqual([]);
    expect(chips({ assignees: ["unassigned", "someone"] })).toEqual([
      "Assignee | Unassigned, someone",
    ]);
    const [chip] = active({ assignees: [] });
    expect(chip?.without.assignees).toBeUndefined();
  });

  test("INB-84 the agent chip names the agent and the turn, and its × keeps who the list is for and the search", () => {
    const address = at({ agent: "s-1", section: "needs-you", assignees: [], q: "deploy" });
    expect(chips(address)[0]).toBe("Agent | Builder, waiting on you");
    const [chip] = active(address, "Builder");
    expect(chip?.without).toEqual({ ...address, agent: undefined, section: undefined });
  });

  test("INB-85 Clear filters clears the agent, the turn, the four fields and the assignee, and keeps the order, the grouping, the view and the search", () => {
    const kept = { group: "priority", sort: "urgency", show: "done", q: "deploy" } as const;
    const cleared = withoutFilters(filters(), {
      ...kept,
      agent: "s-1",
      section: "needs-you",
      assignees: [],
      filters: { priority: ["P1"] },
    });
    expect(activeFilters(filters(), cleared)).toEqual([]);
    expect(cleared).toMatchObject(kept);
  });
});
