import { describe, expect, test } from "bun:test";

import type { InboxRow } from "@/upstream/contract";
import type { InboxListRow } from "@/upstream/logic/inbox";
import { INBOX_ASKS } from "../../../tests/inbox";
import { reader } from "../../../tests/writes";
import { inboxChips, type PickerField, pickerValues, withChosen, withoutFilters } from "./filters";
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
const values = (
  field: PickerField,
  address: Partial<InboxListAddress> = {},
  people: string[] = []
) => pickerValues({ field, address: at(address), candidates: ROWS, viewer: reader.login, people });
const counted = (field: PickerField, address: Partial<InboxListAddress> = {}) =>
  values(field, address).map(({ value, count }) => [value, count]);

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
      "reply",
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
    const counts = pickerValues({
      field: "assignee",
      address: at({ assignees: [] }),
      candidates,
      viewer: reader.login,
      people: ["someone"],
    }).map(({ value, count }) => [value, count]);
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
    const address = withChosen(at({ filters: { priority: ["P1"] } }), "priority", []);
    expect(address.filters).toBeUndefined();
    expect(withChosen(at({}), "assignee", []).assignees).toEqual([]);
  });
});

describe("the chips", () => {
  const chips = (address: Partial<InboxListAddress>) =>
    inboxChips(at(address), reader.login, "Builder").map(
      ({ field, operator, value }) => `${field} | ${operator} | ${value}`
    );

  test("INB-83 a chip shows only for a set filter, and names every value of its field", () => {
    expect(chips({})).toEqual([]);
    expect(chips({ filters: { priority: ["P1", "P2"], type: ["reply"] } })).toEqual([
      "Type | is | Reply",
      "Priority | is any of | P1, P2",
    ]);
    const [chip] = inboxChips(at({ filters: { priority: ["P1"] } }), reader.login, undefined);
    expect(chip?.without.filters).toBeUndefined();
  });

  test("INB-79 the assignee chip names who the list is for, and its × gives the reader's own list back", () => {
    expect(chips({ assignees: [] })).toEqual(["Assignee | is | Everyone"]);
    expect(chips({ assignees: [reader.login] })).toEqual([]);
    expect(chips({ assignees: ["unassigned", "someone"] })).toEqual([
      "Assignee | is any of | Unassigned, someone",
    ]);
    const [chip] = inboxChips(at({ assignees: [] }), reader.login, undefined);
    expect(chip?.without.assignees).toBeUndefined();
  });

  test("INB-84 the agent chip names the agent and the turn, and its × keeps who the list is for and the search", () => {
    const address = at({ agent: "s-1", section: "needs-you", assignees: [], q: "deploy" });
    expect(chips(address)[0]).toBe("Agent | is | Builder, waiting on you");
    const [chip] = inboxChips(address, reader.login, "Builder");
    expect(chip?.without).toEqual({ ...address, agent: undefined, section: undefined });
  });

  test("INB-85 Clear filters clears the agent, the turn, the four fields and the assignee, and keeps the order, the grouping, the view and the search", () => {
    const kept = { group: "priority", sort: "urgency", show: "dismissed", q: "deploy" } as const;
    const cleared = withoutFilters({
      ...kept,
      agent: "s-1",
      section: "needs-you",
      assignees: [],
      filters: { priority: ["P1"] },
    });
    expect(inboxChips(cleared, reader.login, undefined)).toEqual([]);
    expect(cleared).toMatchObject(kept);
  });
});
