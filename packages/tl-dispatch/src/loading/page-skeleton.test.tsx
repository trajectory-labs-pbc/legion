import { afterEach, describe, expect, test } from "bun:test";
import { render } from "../../tests/react";
import { onFakeClock, tick } from "../../tests/upstream";
import { PageFallback, SkeletonRows } from "./page-skeleton";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

describe("PageFallback", () => {
  test("SHL-43 draws nothing for 200 ms, then a page-neutral skeleton: the header's bar and ListRow's skeleton rows", async () => {
    await onFakeClock(async () => {
      const view = render(<PageFallback />);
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
