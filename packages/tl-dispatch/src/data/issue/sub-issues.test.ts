import { describe, expect, test } from "bun:test";

import type { IssueChild } from "@/upstream/contract";
import { otherLinksOf, pullRequestsOf, subIssuesOf } from "./sub-issues";

const child = (key: string, status: string, more: Partial<IssueChild> = {}): IssueChild => ({
  active_at: "2026-12-01T00:00:00Z",
  blockers: [],
  external_links: [],
  key,
  status,
  subtree_done: status === "done" ? 1 : 0,
  subtree_total: 1,
  title: key,
  ...more,
});

const keys = (rows: readonly { key: string }[]) => rows.map((row) => row.key);

describe("subIssuesOf", () => {
  test("lists what is left by how far along it is, and what is done apart, newest first", () => {
    const { open, done, active } = subIssuesOf([
      child("A-1", "done", { active_at: "2026-12-01T00:00:00Z" }),
      child("A-2", "backlog"),
      child("A-3", "in_progress"),
      child("A-4", "needs_review"),
      child("A-5", "done", { active_at: "2026-12-02T00:00:00Z" }),
      child("A-6", "todo"),
    ]);
    expect(keys(open)).toEqual(["A-4", "A-3", "A-6", "A-2"]);
    expect(keys(done)).toEqual(["A-5", "A-1"]);
    expect(active).toBe(2);
  });

  test("puts the newest activity first within a status", () => {
    const { open } = subIssuesOf([
      child("A-1", "todo", { active_at: "2026-12-01T00:00:00Z" }),
      child("A-2", "todo", { active_at: "2026-12-03T00:00:00Z" }),
    ]);
    expect(keys(open)).toEqual(["A-2", "A-1"]);
  });

  test("says what a sub-issue still waits on, and leaves out a sibling that is done", () => {
    const { open } = subIssuesOf([
      child("A-1", "done"),
      child("A-2", "todo", { needs: ["A-1", "A-3", "B-9"] }),
      child("A-3", "in_progress"),
    ]);
    expect(open.find((row) => row.key === "A-2")?.waitsOn).toEqual(["A-3", "B-9"]);
  });

  test("counts what is under a sub-issue without the sub-issue itself", () => {
    const { open, done } = subIssuesOf([
      child("A-1", "in_progress"),
      child("A-2", "in_progress", { subtree_done: 2, subtree_total: 4 }),
      child("A-3", "done", { subtree_done: 3, subtree_total: 3 }),
    ]);
    expect(open.map((row) => row.below)).toEqual([undefined, { done: 2, total: 3 }]);
    expect(done[0]?.below).toEqual({ done: 2, total: 2 });
  });

  test("puts a status it does not know last", () => {
    expect(keys(subIssuesOf([child("A-1", "paused"), child("A-2", "triage")]).open)).toEqual([
      "A-2",
      "A-1",
    ]);
  });
});

describe("pullRequestsOf", () => {
  test("names each GitHub pull request by its number and leaves out other links", () => {
    // An owner may be named "pull", and an address may end in a slash.
    const pulls = [
      "https://github.com/acme/checkout/pull/431",
      "https://github.com/pull/1/pull/5/",
    ];
    const issue = { url: "https://github.com/acme/checkout/issues/9" };
    const links = [...pulls.map((url) => ({ url })), issue];
    expect(pullRequestsOf(links)).toEqual([
      { name: "#431", url: pulls[0] },
      { name: "#5", url: pulls[1] },
    ]);
    expect(otherLinksOf(links)).toEqual([issue]);
  });
});
