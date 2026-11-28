import { afterEach, describe, expect, test } from "bun:test";
import { render } from "../../tests/react";
import { onFakeClock, tick } from "../../tests/upstream";
import { TableSkeleton } from "./table-skeleton";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

describe("TableSkeleton", () => {
  test("draws a table, not list rows: its head, and still cells where its rows land", async () => {
    await onFakeClock(async () => {
      const view = render(
        <TableSkeleton headings={["Machine", "Expires", ""]} label="Loading logins" />
      );
      cleanups.push(() => view.unmount());
      await tick(150);
      expect(view.container.innerHTML).toBe("");
      await tick(100);
      const status = view.container.querySelector('[role="status"]');
      expect(status?.getAttribute("aria-label")).toBe("Loading logins");
      expect(status?.querySelector('[data-slot="list-row-skeleton"]')).toBeNull();
      const head = [...(status?.querySelectorAll("th") ?? [])].map((cell) => cell.textContent);
      expect(head).toEqual(["Machine", "Expires", ""]);
      const rows = status?.querySelectorAll("tbody tr") ?? [];
      expect(rows).toHaveLength(3);
      // A column with no heading (the actions) draws no still cell.
      for (const row of rows)
        expect(row.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
    });
  });
});
