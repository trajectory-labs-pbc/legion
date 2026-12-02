import { expect, it } from "bun:test";

import type { IssueSummary } from "@/upstream/contract";
import { type IssuePageQuery, readOpenIssues } from "./store";

const T0 = Date.parse("2026-12-02T12:00:00Z");

function rows(count: number, prefix: string, updated: string): IssueSummary[] {
  return Array.from(
    { length: count },
    (_, n) =>
      ({ key: `${prefix}-${n}`, title: "x", status: "todo", updated_at: updated }) as IssueSummary
  );
}

const pageOf = (all: readonly IssueSummary[]) => (query: IssuePageQuery) =>
  Promise.resolve(all.slice(query.offset, query.offset + query.limit));

it("reads 50,000 open issues, then applies 5,000 changes, in under 200 ms", async () => {
  const open = rows(50_000, "A", "2026-12-02T11:00:00Z");
  const changed = rows(5_000, "A", "2026-12-02T12:00:10Z").map((issue, n) =>
    n % 2 === 0 ? { ...issue, status: "done" } : issue
  );
  const started = performance.now();
  const first = await readOpenIssues(pageOf(open), undefined, T0);
  const after = await readOpenIssues(pageOf(changed), first, T0 + 30_000);
  const took = performance.now() - started;
  expect(first.byKey.size).toBe(50_000);
  expect(after.byKey.size).toBe(47_500);
  expect(took).toBeLessThan(200);
});
