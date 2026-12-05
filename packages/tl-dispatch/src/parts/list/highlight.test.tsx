import { afterEach, describe, expect, test } from "bun:test";
import { ListRow } from "@legion/ui/blocks/list-row";
import { fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";

import { appKeymap } from "@/upstream/keys";
import { press } from "../../../tests/keymap";
import { render, settle } from "../../../tests/react";
import { useRowHighlight } from "./highlight";
import { List, ROW_FOCUS } from "./list";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

function Row({ id }: { id: string }): ReactNode {
  return <ListRow {...useRowHighlight(id)} render={<a href={`/x/${id}`} />} title={id} />;
}

/** A highlighting list of `ids`, one group with no header. */
function rowsList(ids: readonly string[]) {
  return (
    <List
      context="issues"
      groups={[
        {
          key: "all",
          rows: ids.map((id) => ({ key: id, node: <Row id={id} /> })),
          more: 0,
          name: undefined,
        },
      ]}
      highlight
      label="Issues"
      onShowMore={() => {}}
    />
  );
}

function mount(ids: readonly string[]) {
  const view = render(rowsList(ids));
  mounted.push(view);
  return view;
}

const highlighted = () =>
  [...document.querySelectorAll("[data-highlighted]")].map((row) =>
    row.getAttribute("data-row-key")
  );
const focusedRow = () =>
  document.activeElement?.closest("[data-row-key]")?.getAttribute("data-row-key");
const rowOf = (id: string) => {
  const row = document.querySelector<HTMLElement>(`[data-row-key="${id}"]`);
  if (row === null) throw new Error(`no row ${id}`);
  return row;
};

describe("LR3 the highlight of a list with no reading pane", () => {
  test("no row is highlighted when the list opens; j and k move the highlight with the focus", () => {
    mount(["CORE-1", "CORE-2", "CORE-3"]);
    expect(highlighted()).toEqual([]);
    press(appKeymap, "j");
    expect(highlighted()).toEqual(["CORE-1"]);
    expect(focusedRow()).toBe("CORE-1");
    press(appKeymap, "j");
    press(appKeymap, "j");
    expect(highlighted()).toEqual(["CORE-3"]);
    press(appKeymap, "k");
    expect(highlighted()).toEqual(["CORE-2"]);
    expect(focusedRow()).toBe("CORE-2");
  });

  test("the arrows move it while a row has the focus", () => {
    mount(["CORE-1", "CORE-2"]);
    press(appKeymap, "j");
    press(appKeymap, "ArrowDown");
    expect(highlighted()).toEqual(["CORE-2"]);
    press(appKeymap, "ArrowUp");
    expect(highlighted()).toEqual(["CORE-1"]);
  });

  test("hover moves it, and the keys go on from the hovered row", () => {
    mount(["CORE-1", "CORE-2", "CORE-3"]);
    settle(() => fireEvent.pointerMove(rowOf("CORE-2")));
    expect(highlighted()).toEqual(["CORE-2"]);
    press(appKeymap, "j");
    expect(highlighted()).toEqual(["CORE-3"]);
    expect(focusedRow()).toBe("CORE-3");
  });

  test("hover over another row takes the focus with it while a row has it, so one row is marked", () => {
    mount(["CORE-1", "CORE-2", "CORE-3"]);
    press(appKeymap, "j");
    settle(() => fireEvent.pointerMove(rowOf("CORE-3")));
    expect(highlighted()).toEqual(["CORE-3"]);
    expect(focusedRow()).toBe("CORE-3");
  });

  test("it follows the row's key through a refetch that adds a row above it", () => {
    const view = mount(["CORE-1", "CORE-2"]);
    press(appKeymap, "j");
    press(appKeymap, "j");
    settle(() => view.rerender(rowsList(["CORE-9", "CORE-1", "CORE-2"])));
    expect(highlighted()).toEqual(["CORE-2"]);
    press(appKeymap, "k");
    expect(highlighted()).toEqual(["CORE-1"]);
  });

  test("the highlighted row is drawn on the secondary background", () => {
    mount(["CORE-1"]);
    press(appKeymap, "j");
    expect(rowOf("CORE-1").className).toContain("data-highlighted:bg-secondary");
    expect(document.activeElement?.matches(ROW_FOCUS)).toBe(true);
  });

  test("LR4 Enter after a hover opens the hovered row from the page's body, and a focused control keeps its Enter", () => {
    const opened: string[] = [];
    const record = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link === null) return;
      event.preventDefault();
      opened.push(link.getAttribute("href") ?? "");
    };
    document.addEventListener("click", record);
    try {
      mount(["CORE-1", "CORE-2", "CORE-3"]);
      settle(() => fireEvent.pointerMove(rowOf("CORE-3")));
      press(appKeymap, "Enter");
      expect(opened).toEqual(["/x/CORE-3"]);
      const control = document.createElement("button");
      document.body.append(control);
      settle(() => control.focus());
      press(appKeymap, "Enter");
      expect(opened).toEqual(["/x/CORE-3"]);
      control.remove();
    } finally {
      document.removeEventListener("click", record);
    }
  });

  test("Enter with no row highlighted does nothing", () => {
    const opened: string[] = [];
    const record = () => opened.push("click");
    document.addEventListener("click", record);
    try {
      mount(["CORE-1"]);
      press(appKeymap, "Enter");
      expect(opened).toEqual([]);
    } finally {
      document.removeEventListener("click", record);
    }
  });

  test("control: a row outside a highlighting list carries its key and no highlight", () => {
    const view = render(<Row id="CORE-1" />);
    mounted.push(view);
    settle(() => fireEvent.pointerMove(rowOf("CORE-1")));
    expect(highlighted()).toEqual([]);
  });
});
