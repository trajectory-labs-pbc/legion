import { describe, expect, it, jest } from "bun:test";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { DisplayMenu, type DisplaySetting } from "#registry/legion/blocks/display-menu";
import { Button } from "#registry/legion/ui/button";

const grouping = (onChange = jest.fn()): DisplaySetting => ({
  id: "group",
  label: "Group by",
  value: "urgency",
  options: [
    { value: "urgency", label: "Urgency" },
    { value: "priority", label: "Priority" },
  ],
  onChange,
});

function Menu({ settings }: { settings: DisplaySetting[] }) {
  const [open, setOpen] = useState(false);
  return (
    <DisplayMenu
      onOpenChange={setOpen}
      open={open}
      settings={settings}
      trigger={<Button variant="outline">Display</Button>}
    />
  );
}

describe("DisplayMenu", () => {
  it("names each setting with its choice", async () => {
    render(<Menu settings={[grouping()]} />);
    await userEvent.click(screen.getByRole("button", { name: "Display" }));
    expect((await screen.findByRole("menuitem")).textContent).toBe("Group byUrgency");
  });

  it("changes a setting through its caller, and closes on the choice", async () => {
    const onChange = jest.fn();
    render(<Menu settings={[grouping(onChange)]} />);
    const trigger = screen.getByRole("button", { name: "Display" });
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("menuitem"));
    expect(
      (await screen.findByRole("menuitemradio", { name: "Urgency" })).getAttribute("aria-checked")
    ).toBe("true");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Priority" }));
    expect(onChange.mock.calls).toEqual([["priority"]]);
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it("opens a setting with the right arrow and goes back with Escape", async () => {
    render(<Menu settings={[grouping()]} />);
    await userEvent.click(screen.getByRole("button", { name: "Display" }));
    await screen.findByRole("menuitem");
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    await screen.findByRole("menuitemradio", { name: "Priority" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menuitemradio")).toBeNull());
    expect(screen.getByRole("menuitem")).toBeDefined();
  });
});
