import { describe, expect, test } from "bun:test";

import type { DeliveryPR } from "@/upstream/contract";
import {
  DEFAULT_SORT,
  type DeliverySortId,
  deliveryRows,
  nextSort,
  sortedRows,
} from "./delivery-list";

const pr = (number: number, overrides: Partial<DeliveryPR> = {}): DeliveryPR => ({
  additions: null,
  author: "ana",
  components: null,
  created_at: null,
  deletions: null,
  deploy_run: null,
  deployed_at: null,
  deployed_status: "waiting",
  first_commit_at: null,
  id: `acme/widgets#${number}`,
  issue: null,
  issue_title: null,
  merged_at: "2026-11-01T09:00:00Z",
  number,
  parent_agent: null,
  partial: false,
  priority: null,
  repo: "acme/widgets",
  rework: false,
  sessions: null,
  title: `Change ${number}`,
  unfetchable_reason: null,
  url: `https://code.example.com/acme/widgets/pull/${number}`,
  ...overrides,
});

const rows = deliveryRows({
  color_counts: null,
  prs: [
    pr(9, {
      additions: 10,
      deletions: 2,
      deployed_at: "2026-11-01T10:30:00Z",
      deployed_status: "deployed",
      issue: "ACME-100",
      merged_at: "2026-11-01T10:00:00Z",
      priority: "P1",
      title: "Change 9",
    }),
    pr(10, {
      additions: 1,
      deletions: 1,
      issue: "ACME-99",
      merged_at: "2026-11-01T08:00:00Z",
      priority: "P1",
    }),
    pr(11, {
      deployed_at: "2026-11-01T12:00:00Z",
      deployed_status: "deployed",
      issue: "ACME-5",
      merged_at: "2026-11-01T09:00:00Z",
      parent_agent: "s1",
    }),
    pr(12, { merged_at: "2026-11-01T11:00:00Z", rework: true }),
  ],
  session_groups: null,
});
const order = (id: DeliverySortId, desc = false) =>
  sortedRows(rows, { id, desc }).map((row) => row.pr.number);

describe("the list's sort", () => {
  test("DLV-36 the list starts newest merge first, a header turns its own sort round and another starts from the smallest", () => {
    expect(sortedRows(rows, DEFAULT_SORT).map((row) => row.pr.number)).toEqual([12, 9, 11, 10]);
    expect(nextSort(DEFAULT_SORT, "merged")).toEqual({ id: "merged", desc: false });
    expect(nextSort(DEFAULT_SORT, "size")).toEqual({ id: "size", desc: false });
    expect(nextSort({ id: "size", desc: false }, "size")).toEqual({ id: "size", desc: true });
  });

  test("DLV-37 text compares its digits as numbers, and an issue sorts by priority, then key", () => {
    expect(order("pr")).toEqual([9, 10, 11, 12]);
    expect(order("title", true)).toEqual([12, 11, 10, 9]);
    // P1 before no priority; ACME-99 before ACME-100.
    expect(order("issue")).toEqual([10, 9, 11, 12]);
    expect(order("issue", true)).toEqual([11, 9, 10, 12]);
  });

  test("DLV-37 a row with no value for the column sorts last either way", () => {
    expect(order("size")).toEqual([10, 9, 11, 12]);
    expect(order("size", true)).toEqual([9, 10, 11, 12]);
    expect(order("leadTime")).toEqual([9, 11, 10, 12]);
    expect(order("leadTime", true)).toEqual([11, 9, 10, 12]);
    expect(order("parentAgent", true)).toEqual([11, 9, 10, 12]);
    expect(order("deployed", true)).toEqual([11, 9, 10, 12]);
    expect(order("rework", true)[0]).toBe(12);
  });
});
