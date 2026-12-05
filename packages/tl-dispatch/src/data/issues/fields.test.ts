import { describe, expect, test } from "bun:test";

import { issueRow } from "../../../tests/issues";
import {
  holderOf,
  issueStatuses,
  labelsOf,
  newestFirst,
  priorityOf,
  STATUS_GROUPS,
  statusGroupOf,
} from "./fields";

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

describe("an issue's fields", () => {
  test("the priority is the issue's own, else the one it inherits", () => {
    expect(priorityOf(issueRow({ key: "CORE-1", priority: 1, resolved_priority: 1 }))).toBe(1);
    expect(
      priorityOf(issueRow({ key: "CORE-2", resolved_priority: 0, priority_from: "CORE-1" }))
    ).toBe(0);
    expect(priorityOf(issueRow({ key: "CORE-3" }))).toBeNull();
  });

  describe("R3 the holder", () => {
    const at = "2026-12-02T11:00:00Z";
    const claimedBy = (actor: { kind: string; id: string; origin?: { session_title: string } }) =>
      holderOf(issueRow({ key: "CORE-1", assignee: "bo", claim: { actor, at } }));

    test("a session is named by its title, else its short id", () => {
      const titled = { kind: "session", id: "0123456789", origin: { session_title: "Builder" } };
      expect(claimedBy(titled)).toEqual({ kind: "session", name: "Builder" });
      expect(claimedBy({ kind: "session", id: "0123456789" })).toEqual({
        kind: "session",
        name: "session:01234567…",
      });
    });

    test("a person's claim names the person, over the assignee", () => {
      expect(claimedBy({ kind: "user", id: "ada" })).toEqual({ kind: "user", name: "ada" });
    });

    test("a claim of another kind is the holder too", () => {
      expect(claimedBy({ kind: "system", id: "scheduler" })).toEqual({
        kind: "system",
        name: "scheduler",
      });
    });

    test("with no claim, the assignee alone; with neither, none", () => {
      expect(holderOf(issueRow({ key: "CORE-3", assignee: "bo" }))).toEqual({
        kind: "assignee",
        name: "bo",
      });
      expect(holderOf(issueRow({ key: "CORE-4" }))).toBeUndefined();
    });
  });

  test("an issue with no labels has none", () => {
    expect(labelsOf(issueRow({ key: "CORE-1", labels: null }))).toEqual([]);
  });

  test("newest update first", () => {
    const rows = [
      issueRow({ key: "CORE-1", updated_at: "2026-12-01T10:00:00Z" }),
      issueRow({ key: "CORE-2", updated_at: "2026-12-02T10:00:00Z" }),
    ];
    expect([...rows].sort(newestFirst).map((row) => row.key)).toEqual(["CORE-2", "CORE-1"]);
  });
});
