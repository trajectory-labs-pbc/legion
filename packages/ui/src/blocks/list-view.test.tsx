import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { ListView, type ListViewGroup } from "#registry/legion/blocks/list-view";

/** A row that keeps a count of its own, so a remount shows as a count back at zero. */
function Counter({ name }: { name: string }) {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)} type="button">
      {name} {count}
    </button>
  );
}

const row = (key: string) => ({ key, node: <Counter name={key} /> });

describe("ListView", () => {
  it("draws each header, row and end as an item of one list, each naming its group", () => {
    const groups: ListViewGroup[] = [
      { key: "high", header: "High", rows: [row("a"), row("b")], end: "Show more" },
      { key: "low", rows: [row("c")] },
    ];
    render(<ListView aria-label="Rows" groups={groups} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "High",
      "a 0",
      "b 0",
      "Show more",
      "c 0",
    ]);
    expect(items.map((item) => item.dataset.listGroup)).toEqual([
      "high",
      "high",
      "high",
      "high",
      "low",
    ]);
    // Only a header stays at the list's top.
    expect(items.map((item) => item.className.includes("sticky"))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(screen.getByRole("list", { name: "Rows" }).children).toHaveLength(5);
  });

  it("moves a row that changes group, and keeps its state", async () => {
    const { rerender } = render(
      <ListView
        groups={[
          { key: "high", header: "High", rows: [row("a")] },
          { key: "low", header: "Low", rows: [] },
        ]}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "a 0" }));
    rerender(
      <ListView
        groups={[
          { key: "high", header: "High", rows: [] },
          { key: "low", header: "Low", rows: [row("a")] },
        ]}
      />
    );
    const moved = screen.getByRole("button", { name: "a 1" });
    expect(moved.closest("li")?.dataset.listGroup).toBe("low");
  });
});
