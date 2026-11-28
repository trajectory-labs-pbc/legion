import { afterEach, describe, expect, test } from "bun:test";
import { MetricCard, MetricGrid } from "@legion/ui/blocks/metric-grid";
import { render } from "../../tests/react";
import { onFakeClock, tick } from "../../tests/upstream";
import {
  DashboardSkeleton,
  PageFallback,
  PaneSkeleton,
  pageFallbackFor,
  RecordSkeleton,
  SkeletonRows,
} from "./page-skeleton";

const ListPageFallback = pageFallbackFor("list");
const TwoLineListPageFallback = pageFallbackFor("two-line-list");
const DashboardPageFallback = pageFallbackFor("dashboard");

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

  test("a grouped list's fallback starts with the band, as the read's grouped skeleton does", async () => {
    await onFakeClock(async () => {
      for (const [kind, lines] of [
        ["grouped-list", 1],
        ["grouped-two-line-list", 2],
      ] as const) {
        const Fallback = pageFallbackFor(kind);
        const route = render(<Fallback />);
        cleanups.push(() => route.unmount());
        const read = render(<SkeletonRows grouped label="Loading the page" lines={lines} />);
        cleanups.push(() => read.unmount());
        await tick(250);
        const status = route.container.querySelector('[role="status"]');
        expect(status?.firstElementChild?.getAttribute("data-slot")).toBe("group-header-skeleton");
        // The same markup under the bar, so nothing moves 36 px when the page's code arrives.
        expect(status?.outerHTML).toBe(
          read.container.querySelector('[role="status"]')?.outerHTML ?? ""
        );
        route.unmount();
        read.unmount();
      }
    });
  });

  test("a page that is not a list loads as its header's bar alone, flush, with no rows", async () => {
    await onFakeClock(async () => {
      const view = render(<PageFallback />);
      cleanups.push(() => view.unmount());
      await tick(250);
      const frame = view.container.querySelector('[aria-busy="true"]');
      const status = frame?.querySelector('[role="status"]');
      expect(status?.getAttribute("aria-label")).toBe("Loading the page");
      expect(frame?.querySelectorAll('[data-slot="list-row-skeleton"]')).toHaveLength(0);
      // The bar is the frame's first part, with no padding around the frame to move it, and is
      // inside the status, which an empty status would not size: readers would find it hidden.
      expect(frame?.firstElementChild).toBe(status);
      expect(status?.firstElementChild?.className).toContain("h-11");
      expect(frame?.className).not.toMatch(/(^|\s)(p|px|py|pt)-/);
    });
  });

  test.each([
    [undefined, "record"],
    ["panel", "record-panel"],
    ["outline", "record-outline"],
  ] as const)("a record page with side %p loads as RecordSkeleton draws it, with no rows", async (side, kind) => {
    await onFakeClock(async () => {
      const Fallback = pageFallbackFor(kind);
      const route = render(<Fallback />);
      cleanups.push(() => route.unmount());
      const read = render(<RecordSkeleton label="Loading the page" side={side} />);
      cleanups.push(() => read.unmount());
      await tick(250);
      expect(route.container.querySelector('[data-slot="record-frame-skeleton"]')).not.toBeNull();
      // The same markup, so nothing moves or changes width when the record's code arrives.
      expect(route.container.innerHTML).toBe(read.container.innerHTML);
    });
  });

  test("a dashboard loads as its header's bar and its cards' outlines, the read's own skeleton, with no rows", async () => {
    await onFakeClock(async () => {
      const view = render(<DashboardPageFallback />);
      cleanups.push(() => view.unmount());
      await tick(150);
      expect(view.container.innerHTML).toBe("");
      await tick(100);
      const frame = view.container.querySelector('[aria-busy="true"]');
      expect(frame?.firstElementChild?.className).toContain("h-11");
      expect(frame?.querySelectorAll('[data-slot="list-row-skeleton"]')).toHaveLength(0);
      const cards = frame?.querySelectorAll('[data-slot="metric-card-skeleton"]') ?? [];
      expect(cards.length).toBeGreaterThan(0);
      // In the columns of the real grid, with the real card's corner and edge.
      const real = render(
        <MetricGrid>
          <MetricCard title="Lead time" />
        </MetricGrid>
      );
      cleanups.push(() => real.unmount());
      const realCard = real.container.querySelector('[data-slot="metric-card"]');
      for (const card of cards) {
        expect(card.parentElement?.className).toBe(realCard?.parentElement?.className);
        for (const part of ["rounded-lg", "border", "border-border"]) {
          expect(realCard?.className.split(" ")).toContain(part);
          expect(card.className.split(" ")).toContain(part);
        }
      }
      // The read draws the same body under the page's real header, so the cards stay put.
      const read = render(<DashboardSkeleton label="Loading the page" />);
      cleanups.push(() => read.unmount());
      expect(frame?.lastElementChild?.outerHTML).toBe(read.container.innerHTML);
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

describe("RecordSkeleton", () => {
  test("draws a record's frame at once, and its header's still breadcrumb and title after the one wait, with no rows", async () => {
    await onFakeClock(async () => {
      const view = render(<RecordSkeleton label="Loading document" />);
      cleanups.push(() => view.unmount());
      const frame = view.container.querySelector('[data-slot="record-skeleton"]');
      const lines = () => view.container.querySelectorAll('[data-slot="skeleton"]');
      expect(frame?.getAttribute("aria-busy")).toBe("true");
      expect(frame?.querySelector('[role="status"]')?.getAttribute("aria-label")).toBe(
        "Loading document"
      );
      expect(lines()).toHaveLength(0);
      await tick(250);
      // The breadcrumb and the title, and nothing of the body.
      expect(lines()).toHaveLength(2);
      expect(view.container.querySelector('[data-slot="list-row-skeleton"]')).toBeNull();
    });
  });
});

describe("PaneSkeleton", () => {
  test("draws three still lines after the one wait, and no sentence", async () => {
    await onFakeClock(async () => {
      const view = render(<PaneSkeleton label="Loading messages" />);
      cleanups.push(() => view.unmount());
      const lines = () => view.container.querySelectorAll('[data-slot="skeleton"]');
      expect(lines()).toHaveLength(0);
      await tick(250);
      expect(lines()).toHaveLength(3);
      expect(view.container.textContent).toBe("");
    });
  });
});
