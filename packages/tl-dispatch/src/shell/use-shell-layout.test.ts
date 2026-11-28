import { describe, expect, test } from "bun:test";
import { ListPageFallback, PageFallback, TwoLineListPageFallback } from "@/loading/page-skeleton";

import { IssueFrameFallback, IssuePageFallback } from "./page-fallbacks";
import { pageFallbackOf } from "./use-shell-layout";

describe("pageFallbackOf", () => {
  test("SHL-43 the issue frame loads in its outline, an issue page in its tabs, any other page with no tabs", () => {
    expect(pageFallbackOf(true, "AB-1")).toBe(IssueFrameFallback);
    expect(pageFallbackOf(false, "AB-1")).toBe(IssuePageFallback);
    expect(pageFallbackOf(false, undefined)).toBe(PageFallback);
  });

  test("a list page loads with skeleton rows of its line count under its header; no other page draws rows", () => {
    expect(pageFallbackOf(false, undefined, 1)).toBe(ListPageFallback);
    expect(pageFallbackOf(false, undefined, 2)).toBe(TwoLineListPageFallback);
    expect(pageFallbackOf(false, undefined)).toBe(PageFallback);
  });
});
