import { expect, it } from "bun:test";

import type { IssueSummary } from "@/upstream/contract";
import { issueRow } from "../../../tests/issues";
import { type IssueListQuery, readOpenIssues } from "./store";

const T0 = Date.parse("2026-12-02T12:00:00Z");

function rows(count: number, updated: string, closedEvery: number): IssueSummary[] {
  return Array.from({ length: count }, (_, n) => {
    const closed = closedEvery > 0 && n % closedEvery === 0;
    return issueRow({
      key: `A-${n}`,
      status: closed ? "done" : "todo",
      updated_at: updated,
      closed_at: closed ? updated : null,
    });
  });
}

const listOf = (open: IssueSummary[], changed: IssueSummary[]) => (query: IssueListQuery) =>
  Promise.resolve("open" in query ? open : changed);

// A wide bound: it catches a read that turns quadratic, not a slow runner.
it("reads 50,000 open issues, then applies 5,000 changes, in under a second", async () => {
  const list = listOf(
    rows(50_000, "2026-12-02T11:00:00Z", 0),
    rows(5_000, "2026-12-02T12:00:10Z", 2)
  );
  const started = performance.now();
  const first = await readOpenIssues(list, undefined, T0);
  const after = await readOpenIssues(list, first, T0 + 30_000);
  const took = performance.now() - started;
  expect(first.byKey.size).toBe(50_000);
  expect(after.byKey.size).toBe(47_500);
  expect(took).toBeLessThan(1_000);
});
