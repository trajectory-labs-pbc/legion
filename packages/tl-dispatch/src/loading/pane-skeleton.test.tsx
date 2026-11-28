import { afterEach, describe, expect, test } from "bun:test";
import { render } from "../../tests/react";
import { onFakeClock, tick } from "../../tests/upstream";
import { PaneSkeleton } from "./pane-skeleton";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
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
