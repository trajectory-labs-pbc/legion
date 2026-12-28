import { describe, expect, test } from "bun:test";

import { holderOf, issueStatuses, STATUS_GROUPS, statusGroupOf } from "./fields";

describe("the status groups", () => {
  test("SP8 Not started, Ready, In flight and Done hold the statuses in this order", () => {
    expect(STATUS_GROUPS.map((group) => [group.label, group.statuses])).toEqual([
      ["Not started", ["triage", "icebox", "backlog"]],
      ["Ready", ["todo"]],
      ["In flight", ["in_progress", "testing", "needs_review", "retro"]],
      ["Done", ["done"]],
    ]);
  });

  test("SP8 every status is in exactly one group", () => {
    for (const status of issueStatuses) {
      expect(STATUS_GROUPS.filter((group) => group.statuses.includes(status))).toHaveLength(1);
    }
    expect(STATUS_GROUPS.flatMap((group) => group.statuses)).toHaveLength(issueStatuses.length);
  });

  test("a status this app does not know is in no group", () => {
    expect(statusGroupOf("testing")?.key).toBe("in-flight");
    expect(statusGroupOf("parked")).toBeUndefined();
  });
});

describe("R3 the holder", () => {
  const claimedBy = (actor: { kind: string; id: string; origin?: { session_title: string } }) =>
    holderOf({ actor, at: "2026-12-02T11:00:00Z" });

  test("a session is named by its title, else its short id", () => {
    const titled = { kind: "session", id: "0123456789", origin: { session_title: "Builder" } };
    expect(claimedBy(titled)).toEqual({ kind: "session", name: "Builder" });
    expect(claimedBy({ kind: "session", id: "0123456789" })).toEqual({
      kind: "session",
      name: "session:01234567…",
    });
  });

  test("a claim of any other kind names its actor", () => {
    expect(claimedBy({ kind: "user", id: "ada" })).toEqual({ kind: "user", name: "ada" });
    expect(claimedBy({ kind: "system", id: "scheduler" })).toEqual({
      kind: "system",
      name: "scheduler",
    });
  });

  test("an issue nobody claims has none", () => {
    expect(holderOf(null)).toBeUndefined();
    expect(holderOf(undefined)).toBeUndefined();
  });
});
