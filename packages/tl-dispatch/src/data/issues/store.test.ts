import { describe, expect, test } from "bun:test";

import type { IssueSummary } from "@/upstream/contract";
import { compareTimestamps } from "@/upstream/logic/timestamps";
import { closedRow, issueRow } from "../../../tests/issues";
import {
  CHANGED_OVERLAP_MS,
  CHANGED_READ_EVERY_MS,
  FULL_READ_EVERY_MS,
  type IssueListQuery,
  type OpenIssues,
  readOpenIssues,
} from "./store";

const at = (time: string) => `2026-12-02T${time}Z`;
const T0 = Date.parse(at("12:00:00"));

const issue = (key: string, updated: string, fields: Partial<IssueSummary> = {}) =>
  issueRow({ key, updated_at: at(updated), ...fields });

const closed = (key: string, updated: string) => closedRow({ key, updated_at: at(updated) });

/** A fake server over `rows`, which filters as the route does, and records every query. */
function server(rows: IssueSummary[]) {
  const table = new Map(rows.map((row) => [row.key, row]));
  const asked: IssueListQuery[] = [];
  const list = (query: IssueListQuery) => {
    asked.push(query);
    const all = [...table.values()];
    return Promise.resolve(
      "open" in query
        ? all.filter((row) => row.closed_at == null)
        : all.filter((row) => compareTimestamps(row.updated_at, query.updated_since) >= 0)
    );
  };
  const write = (...written: IssueSummary[]) => {
    for (const row of written) table.set(row.key, row);
  };
  return { asked, list, write };
}

const keys = (issues: OpenIssues) => [...issues.byKey.keys()].sort();
const since = (time: string) => new Date(Date.parse(at(time)) - CHANGED_OVERLAP_MS).toISOString();

describe("readOpenIssues", () => {
  test("reads every open issue in one request on the first read", async () => {
    const s = server([issue("A-1", "11:00:00"), closed("A-2", "11:10:00")]);
    const issues = await readOpenIssues(s.list, undefined, T0);
    expect(keys(issues)).toEqual(["A-1"]);
    expect(issues.newest).toBe(at("11:00:00"));
    expect(issues.fullAt).toBe(T0);
    expect(s.asked).toEqual([{ open: true }]);
  });

  test("answers the same object when nothing changed, though the newest issue comes back", async () => {
    const s = server([issue("A-1", "11:00:00"), issue("A-2", "11:30:00.123456")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(s.asked[1]).toEqual({ updated_since: since("11:30:00.123") });
    expect(after).toBe(before);
  });

  test("puts a changed or new open issue and drops a closed one", async () => {
    const s = server([
      issue("A-1", "11:00:00"),
      issue("A-2", "11:00:00"),
      issue("A-3", "11:00:00"),
    ]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(
      issue("A-1", "12:00:05", { status: "in_progress" }),
      closed("A-2", "12:00:06"),
      issue("A-9", "12:00:07")
    );
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(keys(after)).toEqual(["A-1", "A-3", "A-9"]);
    expect(after.byKey.get("A-1")?.status).toBe("in_progress");
    expect(after.newest).toBe(at("12:00:07"));
    expect(after.fullAt).toBe(T0);
  });

  test("replaces a held issue whose events moved on under the same updated_at", async () => {
    const s = server([issue("A-1", "11:00:00", { last_seq: 3 })]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(issue("A-1", "11:00:00", { last_seq: 4 }));
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(after).not.toBe(before);
    expect(after.byKey.get("A-1")?.last_seq).toBe(4);
  });

  test("takes the newest update to the microsecond the server writes", async () => {
    // `Date.parse` reads both as one millisecond, and text order puts `.12Z` after `.1201Z`.
    const s = server([issue("A-1", "11:00:00.12"), issue("A-2", "11:00:00.1201")]);
    const read = await readOpenIssues(s.list, undefined, T0);
    expect(read.newest).toBe(at("11:00:00.1201"));
  });

  test("keeps its newest update through a full read whose open issues are all older", async () => {
    const s = server([issue("A-1", "11:00:00")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(closed("B-1", "11:40:00"));
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    const full = await readOpenIssues(s.list, after, T0 + FULL_READ_EVERY_MS);
    expect(full.fullAt).toBe(T0 + FULL_READ_EVERY_MS);
    expect(full.newest).toBe(at("11:40:00"));
  });

  test("moves its newest update past a closed issue it did not hold, and skips it when it comes back", async () => {
    const s = server([issue("A-1", "11:00:00")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(closed("B-1", "11:40:00"));
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(keys(after)).toEqual(["A-1"]);
    expect(after.newest).toBe(at("11:40:00"));
    const again = await readOpenIssues(s.list, after, T0 + 60_000);
    expect(s.asked[2]).toEqual({ updated_since: since("11:40:00") });
    expect(again).toBe(after);
  });

  test("reads all open issues again once the last full read is 10 minutes old", async () => {
    const s = server([issue("A-1", "11:00:00"), issue("A-2", "11:00:00")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    // A-2 closes with an older time than the newest update, which only a full read sees.
    s.write(closed("A-2", "10:00:00"));
    const early = await readOpenIssues(s.list, before, T0 + FULL_READ_EVERY_MS - 1);
    expect(keys(early)).toEqual(["A-1", "A-2"]);
    const late = await readOpenIssues(s.list, before, T0 + FULL_READ_EVERY_MS);
    expect(keys(late)).toEqual(["A-1"]);
    expect(late.fullAt).toBe(T0 + FULL_READ_EVERY_MS);
  });

  test("reads a write that commits four minutes after its updated_at", async () => {
    const s = server([issue("A-1", "11:40:00")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(issue("A-2", "11:36:00"));
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(keys(after)).toEqual(["A-1", "A-2"]);
  });

  test("reads changed issues after a clock step back of one tick, and all after more", async () => {
    const s = server([issue("A-1", "11:00:00")]);
    const before = await readOpenIssues(s.list, undefined, T0);
    await readOpenIssues(s.list, before, T0 - CHANGED_READ_EVERY_MS);
    await readOpenIssues(s.list, before, T0 - CHANGED_READ_EVERY_MS - 1);
    expect(s.asked).toEqual([{ open: true }, { updated_since: since("11:00:00") }, { open: true }]);
  });

  test("reads all open issues again while it has read no update for a changed read to start from", async () => {
    const s = server([]);
    const before = await readOpenIssues(s.list, undefined, T0);
    s.write(issue("A-1", "11:59:00"));
    const after = await readOpenIssues(s.list, before, T0 + 30_000);
    expect(s.asked).toEqual([{ open: true }, { open: true }]);
    expect(keys(after)).toEqual(["A-1"]);
  });
});
