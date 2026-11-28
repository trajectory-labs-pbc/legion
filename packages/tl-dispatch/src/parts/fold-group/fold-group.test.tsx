import { afterEach, describe, expect, test } from "bun:test";
import { ListView } from "@legion/ui/blocks/list-view";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import { useListFolds } from "@/stores/list-folds";
import { useFoldGroups } from "./fold-group";

afterEach(cleanup);

const GROUPS = [
  { key: "active", title: "Active", rows: ["a1", "a2"] },
  { key: "idle", title: "Idle", rows: ["i1"] },
  { key: "quiet", title: "Quiet", rows: ["q1"] },
];

function Walked({ list = "fold-group.test", named }: { list?: string; named?: string }) {
  const folds = useFoldGroups(list, GROUPS, (id) => id, named);
  return (
    <>
      <output>{folds.walk.join(" ")}</output>
      <ListView aria-label="Rows" groups={folds.draw((id) => <span>{id}</span>)} />
    </>
  );
}

const idle = () => screen.getByRole("button", { name: /Idle/ });

describe("useFoldGroups", () => {
  test("walks the rows of the open groups only, so the keys never land on a folded row", () => {
    render(<Walked />);
    expect(screen.getByRole("status").textContent).toBe("a1 a2 i1 q1");
    act(() => {
      fireEvent.click(idle());
    });
    expect(screen.getByRole("status").textContent).toBe("a1 a2 q1");
    expect(screen.queryByText("i1")).toBeNull();
    act(() => {
      fireEvent.click(idle());
    });
    expect(screen.getByRole("status").textContent).toBe("a1 a2 i1 q1");
  });

  test("opens the folded group of the row the address names, once, and leaves the other folds", () => {
    const list = "fold-group.test.named";
    act(() => {
      useListFolds.getState().toggleFold(list, "idle");
      useListFolds.getState().toggleFold(list, "quiet");
    });
    render(<Walked list={list} named="i1" />);
    expect(idle().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("a1 a2 i1");
    // Folded again while the row stays named, the group stays folded.
    act(() => {
      fireEvent.click(idle());
    });
    expect(idle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByRole("status").textContent).toBe("a1 a2");
  });
});
