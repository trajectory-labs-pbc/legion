import { afterEach, describe, expect, test } from "bun:test";

import { render } from "../../../tests/react";
import { onFakeClock, tick } from "../../../tests/upstream";
import { TurnsSkeleton } from "./turns-skeleton";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

describe("TurnsSkeleton", () => {
  test("a connecting conversation shows still turns after the one wait, and no sentence", async () => {
    await onFakeClock(async () => {
      const view = render(<TurnsSkeleton label="Loading the conversation" />);
      cleanups.push(() => view.unmount());
      const status = view.container.querySelector('[role="status"]');
      expect(status?.getAttribute("aria-label")).toBe("Loading the conversation");
      expect(view.container.querySelector('[data-slot="skeleton"]')).toBeNull();
      await tick(250);
      const turns = view.container.querySelector('[data-slot="turns-skeleton"]');
      expect(turns?.children).toHaveLength(3);
      expect(turns?.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(3);
      expect(view.container.textContent).toBe("");
    });
  });
});
