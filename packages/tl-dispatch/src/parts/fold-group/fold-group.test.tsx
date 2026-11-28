import { afterEach, describe, expect, test } from "bun:test";
import { ListView } from "@legion/ui/blocks/list-view";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useFoldGroups } from "./fold-group";

afterEach(cleanup);

const GROUPS = [
  { key: "active", title: "Active", rows: ["a1", "a2"] },
  { key: "idle", title: "Idle", rows: ["i1"] },
  { key: "quiet", title: "Quiet", rows: ["q1"] },
];

function Walked() {
  const folds = useFoldGroups("fold-group.test", GROUPS, (id) => id);
  return (
    <>
      <output>{folds.walk.join(" ")}</output>
      <ListView aria-label="Rows" groups={folds.draw((id) => <span>{id}</span>)} />
    </>
  );
}

describe("useFoldGroups", () => {
  test("walks the rows of the open groups only, so the keys never land on a folded row", () => {
    render(<Walked />);
    expect(screen.getByRole("status").textContent).toBe("a1 a2 i1 q1");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Idle/ }));
    });
    expect(screen.getByRole("status").textContent).toBe("a1 a2 q1");
    expect(screen.queryByText("i1")).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Idle/ }));
    });
    expect(screen.getByRole("status").textContent).toBe("a1 a2 i1 q1");
  });
});
