import { describe, expect, test } from "bun:test";

import { issueRow } from "../../../tests/issues";
import {
  holderOf,
  issueStatuses,
  labelsOf,
  newestFirst,
  priorityOf,
  projectOf,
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
  test("the project is the key before its number", () => {
    expect(projectOf("CORE-12")).toBe("CORE");
    expect(projectOf("WEB-APP-3")).toBe("WEB-APP");
  });

  test("the priority is the issue's own, else the one it inherits", () => {
    expect(priorityOf(issueRow({ key: "CORE-1", priority: 1, resolved_priority: 1 }))).toBe(1);
    expect(
      priorityOf(issueRow({ key: "CORE-2", resolved_priority: 0, priority_from: "CORE-1" }))
    ).toBe(0);
    expect(priorityOf(issueRow({ key: "CORE-3" }))).toBeNull();
  });

  test("the holder is a session's claim, a person's claim, else the assignee", () => {
    const session = { kind: "session" as const, id: "ses-7" };
    const person = { kind: "user" as const, id: "ada@example.com" };
    const at = "2026-12-02T11:00:00Z";
    expect(
      holderOf(
        issueRow({ key: "CORE-1", assignee: "bo@example.com", claim: { actor: session, at } })
      )
    ).toEqual({ kind: "session", id: "ses-7" });
    expect(
      holderOf(
        issueRow({ key: "CORE-2", assignee: "bo@example.com", claim: { actor: person, at } })
      )
    ).toEqual({ kind: "person", id: "ada@example.com", claimed: true });
    expect(holderOf(issueRow({ key: "CORE-3", assignee: "bo@example.com" }))).toEqual({
      kind: "person",
      id: "bo@example.com",
      claimed: false,
    });
    expect(holderOf(issueRow({ key: "CORE-4" }))).toBeUndefined();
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
