import { afterEach, describe, expect, test } from "bun:test";
import { render } from "../../tests/react";
import { onFakeClock, tick } from "../../tests/upstream";
import {
  ListPageFallback,
  PageFallback,
  ReadingSkeleton,
  SkeletonRows,
  TwoLineListPageFallback,
} from "./page-skeleton";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

describe("PageFallback", () => {
  test("SHL-43 draws nothing for 200 ms, then a list's skeleton: the header's bar and ListRow's skeleton rows", async () => {
    await onFakeClock(async () => {
      const view = render(<ListPageFallback />);
      cleanups.push(() => view.unmount());
      await tick(150);
      expect(view.container.innerHTML).toBe("");
      await tick(100);
      const skeleton = view.container.querySelector('[role="status"]');
      expect(skeleton?.getAttribute("aria-label")).toBe("Loading the page");
      expect(view.container.querySelector('[aria-busy="true"]')).not.toBeNull();
      expect(skeleton?.querySelectorAll('[data-slot="list-row-skeleton"]')).toHaveLength(8);
    });
  });

  test("a list of two-line rows loads as two-line skeleton rows, in the list's 4 px block", async () => {
    await onFakeClock(async () => {
      const view = render(<TwoLineListPageFallback />);
      cleanups.push(() => view.unmount());
      await tick(250);
      const rows = view.container.querySelectorAll('[data-slot="list-row-skeleton"]');
      expect(rows).toHaveLength(8);
      for (const row of rows) expect(row.className).toContain("h-list-row-2");
      expect(rows[0]?.parentElement?.className).toBe("py-1");
    });
  });

  test("a page that is not a list loads as its header's bar alone, flush, with no rows", async () => {
    await onFakeClock(async () => {
      const view = render(<PageFallback />);
      cleanups.push(() => view.unmount());
      await tick(250);
      const frame = view.container.querySelector('[aria-busy="true"]');
      expect(frame?.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe(
        "Loading the page"
      );
      expect(frame?.querySelectorAll('[data-slot="list-row-skeleton"]')).toHaveLength(0);
      // The bar is the frame's first part, with no padding around the frame to move it.
      expect(frame?.firstElementChild?.className).toContain("h-11");
      expect(frame?.className).not.toMatch(/(^|\s)(p|px|py|pt)-/);
    });
  });

  test("a read's skeleton that replaces the route's fallback keeps its wait: 200 ms in all", async () => {
    await onFakeClock(async () => {
      const view = render(<PageFallback />);
      cleanups.push(() => view.unmount());
      await tick(150);
      view.rerender(<SkeletonRows label="Loading agents" />);
      await tick(60);
      expect(view.container.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe(
        "Loading agents"
      );
    });
  });
});

describe("ReadingSkeleton", () => {
  test("draws a document's frame at once, and its still text lines after the one wait", async () => {
    await onFakeClock(async () => {
      const view = render(<ReadingSkeleton label="Loading document" />);
      cleanups.push(() => view.unmount());
      const frame = view.container.querySelector('[data-slot="reading-skeleton"]');
      const lines = () => view.container.querySelectorAll('[data-slot="skeleton"]');
      expect(frame?.getAttribute("aria-busy")).toBe("true");
      expect(frame?.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe(
        "Loading document"
      );
      expect(lines()).toHaveLength(0);
      await tick(250);
      // The title's bar and six lines of text.
      expect(lines()).toHaveLength(7);
    });
  });
});
