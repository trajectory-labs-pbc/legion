import { describe, expect, mock, test } from "bun:test";
import { fireEvent, screen, within } from "@testing-library/react";

import { mount } from "../../../tests/mount";
import { TriggerList } from "./trigger-list";

const ROWS = [
  { id: "compact", label: "/compact", description: "Compact the session's context" },
  { id: "new", label: "/new", mark: "terminal only", description: "Start a new session" },
];

describe("TriggerList", () => {
  test("LV-43 a row shows the command and what it does, and the highlight is the active row", () => {
    mount(
      <TriggerList
        active={0}
        id="slash"
        label="Slash commands"
        onHighlight={() => undefined}
        onPick={() => undefined}
        rows={ROWS}
      />
    );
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
    mount(
      <TriggerList
        active={0}
        id="slash"
        label="Slash commands"
        onHighlight={() => undefined}
        onPick={() => undefined}
        rows={ROWS}
      />
    );
    expect(screen.getAllByRole("option")[1]?.textContent).toBe(
      "/newterminal onlyStart a new session"
    );
  });

  test("LV-43 a press picks a row and keeps the caret in the box", () => {
    const onPick = mock((_index: number) => undefined);
    mount(
      <TriggerList
        active={0}
        id="slash"
        label="Slash commands"
        onHighlight={() => undefined}
        onPick={onPick}
        rows={ROWS}
      />
    );
    const pressed = fireEvent.mouseDown(screen.getAllByRole("option")[1] as HTMLElement);
    expect(onPick).toHaveBeenCalledWith(1);
    // A cancelled press leaves the focus where it was: in the box.
    expect(pressed).toBe(false);
  });
});
