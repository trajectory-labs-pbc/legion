import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen, within } from "@testing-library/react";

import { mount } from "../../../tests/mount";
import { TriggerList, type TriggerNote, type TriggerRow } from "./trigger-list";

const ROWS = [
  { id: "compact", label: "/compact", description: "Compact the session's context" },
  { id: "new", label: "/new", mark: "terminal only", description: "Start a new session" },
];

function mountList({
  rows = ROWS,
  notes,
  onPick = () => undefined,
}: {
  rows?: readonly TriggerRow[];
  notes?: readonly TriggerNote[];
  onPick?: (index: number) => void;
}) {
  mount(
    <TriggerList
      active={0}
      id="list"
      label="Slash commands"
      notes={notes}
      onHighlight={() => undefined}
      onPick={onPick}
      rows={rows}
    />
  );
}

describe("TriggerList", () => {
  test("LV-43 a row shows the command and what it does, and the highlight is the active row", () => {
    mountList({});
    const row = within(screen.getByRole("listbox", { name: "Slash commands" })).getAllByRole(
      "option"
    )[0];
    within(row as HTMLElement).getByText("/compact");
    within(row as HTMLElement).getByText("Compact the session's context");
    expect(row?.getAttribute("aria-selected")).toBe("true");
    expect(row?.hasAttribute("data-highlighted")).toBe(true);
    expect(screen.getAllByRole("option")[1]?.hasAttribute("data-highlighted")).toBe(false);
  });

  test("LV-46 a command only the terminal runs is marked so", () => {
    mountList({});
    expect(screen.getAllByRole("option")[1]?.textContent).toBe(
      "/newterminal onlyStart a new session"
    );
  });

  test("LV-43 a click picks a row and keeps the caret in the box", () => {
    const onPick = mock((_index: number) => undefined);
    mountList({ onPick });
    const row = screen.getAllByRole("option")[1] as HTMLElement;
    // A cancelled press leaves the focus where it was: in the box.
    expect(fireEvent.mouseDown(row)).toBe(false);
    fireEvent.click(row);
    expect(onPick).toHaveBeenCalledWith(1);
  });

  test("LV-48 rows stand under their kinds' headings, and the notes under the rows", () => {
    mountList({
      rows: [
        { id: "a", label: "Planner", group: "Agents" },
        { id: "b", label: "Relay drops a reply", group: "Issues" },
        { id: "c", label: "Retry the relay", group: "Issues" },
      ],
      notes: [{ text: "Could not load references — Dispatch unreachable.", danger: true }],
    });
    const issues = screen.getByRole("group", { name: "Issues" });
    expect(
      within(issues)
        .getAllByRole("option")
        .map((row) => row.textContent)
    ).toEqual(["Relay drops a reply", "Retry the relay"]);
    expect(
      within(screen.getByRole("group", { name: "Agents" })).getAllByRole("option")
    ).toHaveLength(1);
    expect(
      screen.getByText("Could not load references — Dispatch unreachable.").className
    ).toContain("text-danger");
  });

  test("LV-49 a row's parts control lists its parts and picks nothing", () => {
    const onPick = mock((_index: number) => undefined);
    const onPress = mock(() => undefined);
    mountList({
      rows: [
        { id: "a", label: "Planner", group: "Agents", action: { label: "Documents", onPress } },
      ],
      onPick,
    });
    fireEvent.click(screen.getByRole("button", { name: "Documents" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});
