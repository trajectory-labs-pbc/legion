import { describe, expect, test } from "bun:test";
import { PageFallback, pageFallbackFor } from "@/loading/page-skeleton";

import { IssueFrameFallback, IssuePageFallback } from "./page-fallbacks";
import { pageFallbackOf } from "./use-shell-layout";

describe("pageFallbackOf", () => {
  test("SHL-43 the issue frame loads in its outline, an issue page in its tabs, any other page with no tabs", () => {
    expect(pageFallbackOf(true, "AB-1")).toBe(IssueFrameFallback);
    expect(pageFallbackOf(false, "AB-1")).toBe(IssuePageFallback);
    expect(pageFallbackOf(false, undefined)).toBe(PageFallback);
  });

  test("a page loads as the skeleton its layout names; a page that names none, its header bar alone", () => {
    const kinds = [
      "list",
      "two-line-list",
      "grouped-list",
      "grouped-two-line-list",
      "record",
      "record-panel",
      "record-outline",
      "dashboard",
    ] as const;
    for (const kind of kinds)
      expect(pageFallbackOf(false, undefined, kind)).toBe(pageFallbackFor(kind));
    // One fallback for each kind, none of them the bare header bar's.
    const fallbacks = new Set(kinds.map((kind) => pageFallbackOf(false, undefined, kind)));
    expect(fallbacks.size).toBe(kinds.length);
    expect(fallbacks.has(PageFallback)).toBe(false);
    expect(pageFallbackOf(false, undefined)).toBe(PageFallback);
  });

  test("an issue page keeps its tabs whatever skeleton its layout names", () => {
    expect(pageFallbackOf(false, "AB-1", "record")).toBe(IssuePageFallback);
  });
});
