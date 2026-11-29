import { describe, expect, it, vi } from "bun:test";
import { fireEvent, render, screen, within } from "@testing-library/react";

import {
  TriggerList,
  type TriggerNote,
  type TriggerRow,
  triggerRowId,
} from "#registry/legion/ui/trigger-list";

const ROWS: TriggerRow[] = [
  { id: "compact", label: "/compact", description: "Compact the session's context" },
  { id: "new", label: "/new", mark: "terminal only", description: "Start a new session" },
];

function list({
  rows = ROWS,
  notes,
  onPick = () => undefined,
  onHighlight = () => undefined,
}: {
  rows?: readonly TriggerRow[];
  notes?: readonly TriggerNote[];
  onPick?: (index: number) => void;
  onHighlight?: (index: number) => void;
}) {
  return render(
    <TriggerList
      active={0}
      id="list"
      label="Slash commands"
      notes={notes}
      onHighlight={onHighlight}
      onPick={onPick}
      rows={rows}
    />
  );
}

const options = () =>
  within(screen.getByRole("listbox", { name: "Slash commands" })).getAllByRole("option");

describe("TriggerList", () => {
  it("draws each row on one menu line, its description muted and cut", () => {
    list({});
    const [first] = options();
    expect(first?.className).toContain("h-control-sm");
    const description = within(first as HTMLElement).getByText("Compact the session's context");
    expect(description.className).toContain("text-muted-foreground");
    expect(description.className).toContain("truncate");
    expect(first?.id).toBe(triggerRowId("list", 0));
  });

  it("highlights the active row in the overlay's highlight, and the pointer moves it", () => {
    const onHighlight = vi.fn((_index: number) => undefined);
    list({ onHighlight });
    const [first, second] = options();
    expect(first?.getAttribute("aria-selected")).toBe("true");
    expect(first?.hasAttribute("data-highlighted")).toBe(true);
    expect(first?.className).toContain("data-highlighted:bg-accent");
    expect(second?.hasAttribute("data-highlighted")).toBe(false);
    fireEvent.mouseMove(second as HTMLElement);
    expect(onHighlight).toHaveBeenCalledWith(1);
  });

  it("a click picks a row and leaves the focus where it was", () => {
    const onPick = vi.fn((_index: number) => undefined);
    list({ onPick });
    const row = options()[1] as HTMLElement;
    expect(fireEvent.mouseDown(row)).toBe(false);
    fireEvent.click(row);
    expect(onPick).toHaveBeenCalledWith(1);
  });

  it("draws a row's mark beside it", () => {
    list({});
    expect(within(options()[1] as HTMLElement).getByText("terminal only")).toBeDefined();
  });

  it("puts rows under their kinds' headings in the menu's label recipe", () => {
    list({
      rows: [
        { id: "a", label: "Planner", group: "Agents" },
        { id: "b", label: "Relay drops a reply", group: "Issues" },
        { id: "c", label: "Retry the relay", group: "Issues" },
      ],
    });
    const issues = screen.getByRole("group", { name: "Issues" });
    expect(
      within(issues)
        .getAllByRole("option")
        .map((row) => row.textContent)
    ).toEqual(["Relay drops a reply", "Retry the relay"]);
    expect(screen.getByText("Agents").className).toContain("px-2 py-1.5");
  });

  it("says its notes as a status, a failure in the danger tone", () => {
    list({
      notes: [
        { text: "Type 2 more letters to search", danger: false },
        { text: "Could not load references", danger: true },
      ],
    });
    const status = screen.getByRole("status");
    expect(within(status).getByText("Could not load references").className).toContain(
      "text-danger"
    );
    expect(within(status).getByText("Type 2 more letters to search").className).toContain(
      "text-muted-foreground"
    );
  });

  it("a row's control takes no focus, its key is in the row's name, and a press picks nothing", () => {
    const onPick = vi.fn((_index: number) => undefined);
    const onPress = vi.fn(() => undefined);
    list({
      rows: [
        {
          id: "a",
          label: "Planner",
          group: "Agents",
          action: { label: "Documents", key: "Right arrow", onPress },
        },
      ],
      onPick,
    });
    const row = screen.getByRole("option", { name: "Planner Right arrow: Documents" });
    const control = within(row as HTMLElement).getByText("Documents");
    expect(control.getAttribute("tabindex")).toBe("-1");
    expect(control.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(control);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPick).not.toHaveBeenCalled();
  });
});
