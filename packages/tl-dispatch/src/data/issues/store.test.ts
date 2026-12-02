import { describe, expect, it } from "bun:test";

import type { IssueSummary } from "@/upstream/contract";
import {
  CHANGED_OVERLAP_MS,
  FULL_READ_EVERY_MS,
  ISSUE_PAGE_SIZE,
  type IssuePageQuery,
  type OpenIssues,
  readOpenIssues,
} from "./store";

const T0 = Date.parse("2026-12-02T12:00:00Z");

function issue(key: string, fields: Partial<IssueSummary> = {}): IssueSummary {
  return {
    key,
    title: `Title of ${key}`,
    status: "todo",
    updated_at: "2026-12-02T11:00:00Z",
    ...fields,
  } as IssueSummary;
}

/** A fake server: answers each page of `rows` for the query, and records every query. */
function server(answer: (query: IssuePageQuery) => readonly IssueSummary[]) {
  const asked: IssuePageQuery[] = [];
  const page = (query: IssuePageQuery) => {
    asked.push(query);
    const rows = answer(query);
    return Promise.resolve(rows.slice(query.offset, query.offset + query.limit));
  };
  return { asked, page };
}

const keys = (issues: OpenIssues) => [...issues.byKey.keys()].sort();

describe("readOpenIssues", () => {
  it("reads every open issue, a page of 250 at a time, on the first read", async () => {
    const rows = Array.from({ length: 600 }, (_, n) => issue(`A-${n}`));
    const { asked, page } = server(() => rows);
    const issues = await readOpenIssues(page, undefined, T0);
    expect(issues.byKey.size).toBe(600);
    expect(issues.fullAt).toBe(T0);
    expect(asked).toEqual([0, 250, 500].map((offset) => ({ open: true, limit: 250, offset })));
  });

  it("reads one empty page when no issue is open", async () => {
    const { asked, page } = server(() => []);
    const issues = await readOpenIssues(page, undefined, T0);
    expect(issues.byKey.size).toBe(0);
    expect(asked).toHaveLength(1);
  });

  it("reads only the issues changed since the newest update, less the overlap, with no open filter", async () => {
    const first = server(() => [
      issue("A-1", { updated_at: "2026-12-02T11:00:00Z" }),
      issue("A-2", { updated_at: "2026-12-02T11:30:00Z" }),
    ]);
    const before = await readOpenIssues(first.page, undefined, T0);
    const next = server(() => []);
    const after = await readOpenIssues(next.page, before, T0 + 30_000);
    const since = new Date(Date.parse("2026-12-02T11:30:00Z") - CHANGED_OVERLAP_MS).toISOString();
    expect(next.asked).toEqual([{ updated_since: since, limit: ISSUE_PAGE_SIZE, offset: 0 }]);
    // Nothing changed: the same object, so no view draws again.
    expect(after).toBe(before);
  });

  it("reads every page of a changed read: 300 changed issues", async () => {
    const before = await readOpenIssues(server(() => [issue("A-0")]).page, undefined, T0);
    const changed = Array.from({ length: 300 }, (_, n) =>
      issue(`B-${n}`, { updated_at: "2026-12-02T12:00:10Z" })
    );
    const next = server(() => changed);
    const after = await readOpenIssues(next.page, before, T0 + 30_000);
    expect(next.asked.map((query) => query.offset)).toEqual([0, 250]);
    expect(after.byKey.size).toBe(301);
  });

  it("updates a changed issue and drops one changed to done", async () => {
    const before = await readOpenIssues(
      server(() => [issue("A-1"), issue("A-2"), issue("A-3")]).page,
      undefined,
      T0
    );
    const next = server(() => [
      issue("A-1", { status: "in_progress", updated_at: "2026-12-02T12:00:05Z" }),
      issue("A-2", { status: "done", updated_at: "2026-12-02T12:00:06Z" }),
      issue("A-9", { updated_at: "2026-12-02T12:00:07Z" }),
    ]);
    const after = await readOpenIssues(next.page, before, T0 + 30_000);
    expect(keys(after)).toEqual(["A-1", "A-3", "A-9"]);
    expect(after.byKey.get("A-1")?.status).toBe("in_progress");
    expect(after.fullAt).toBe(T0);
  });

  it("reads all open issues again once the last full read is 10 minutes old", async () => {
    const before = await readOpenIssues(
      server(() => [issue("A-1"), issue("A-2")]).page,
      undefined,
      T0
    );
    // A-2 closed with no change the changed read would see; the full read drops it.
    const next = server((query) => (query.open === true ? [issue("A-1")] : []));
    const early = await readOpenIssues(next.page, before, T0 + FULL_READ_EVERY_MS - 1);
    expect(keys(early)).toEqual(["A-1", "A-2"]);
    const late = await readOpenIssues(next.page, before, T0 + FULL_READ_EVERY_MS);
    expect(keys(late)).toEqual(["A-1"]);
    expect(late.fullAt).toBe(T0 + FULL_READ_EVERY_MS);
  });

  it("starts a changed read from the last full read when no issue is held", async () => {
    const before = await readOpenIssues(server(() => []).page, undefined, T0);
    const next = server(() => []);
    await readOpenIssues(next.page, before, T0 + 30_000);
    expect(next.asked[0]?.updated_since).toBe(new Date(T0 - CHANGED_OVERLAP_MS).toISOString());
  });

  it("fails as its page fails, and leaves the issues it was given as they were", async () => {
    const before = await readOpenIssues(server(() => [issue("A-1")]).page, undefined, T0);
    const failing = () => Promise.reject(new Error("offline"));
    expect(readOpenIssues(failing, before, T0 + 30_000)).rejects.toThrow("offline");
    expect(keys(before)).toEqual(["A-1"]);
  });
});
