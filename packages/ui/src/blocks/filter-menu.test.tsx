import { describe, expect, it, jest } from "bun:test";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { FilterMenu, type FilterMenuField } from "#registry/legion/blocks/filter-menu";
import { Button } from "#registry/legion/ui/button";

const priority = (onChange = jest.fn(), selected: string[] = []): FilterMenuField => ({
  id: "priority",
  label: "Priority",
  values: [
    { value: "p0", label: "P0", count: 2 },
    { value: "p1", label: "P1", count: 0 },
    { value: "p2", label: "P2", count: 0 },
  ],
  selected,
  onChange,
  emptyMessage: "No matching priority.",
});

function Picker({ fields }: { fields: FilterMenuField[] }) {
  const [open, setOpen] = useState(false);
  return (
    <FilterMenu
      fields={fields}
      onOpenChange={setOpen}
      open={open}
      trigger={<Button variant="outline">Filter</Button>}
    />
  );
}

const valueRows = () => screen.getAllByRole("menuitemcheckbox").map((row) => row.textContent ?? "");

describe("FilterMenu", () => {
  it("lists the fields with a search, and a field's values with their counts", async () => {
    render(<Picker fields={[priority()]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    expect(screen.getByRole("searchbox", { name: "Search fields" })).toBeDefined();
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    await waitFor(() => expect(valueRows()).toEqual(["P02"]));
  });

  it("folds the values with no rows under one row, and unfolds them", async () => {
    render(<Picker fields={[priority()]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Show 2 options with no matches" })
    );
    await waitFor(() => expect(valueRows()).toEqual(["P02", "P1", "P2"]));
  });

  it("keeps a selected value with no rows out of the fold", async () => {
    render(<Picker fields={[priority(jest.fn(), ["p2"])]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    await waitFor(() => expect(valueRows()).toEqual(["P02", "P2"]));
    expect(screen.getByRole("menuitem", { name: "Show 1 options with no matches" })).toBeDefined();
  });

  it("adds and removes a value through its caller", async () => {
    const onChange = jest.fn();
    render(<Picker fields={[priority(onChange, ["p2"])]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    await userEvent.click(await screen.findByRole("menuitemcheckbox", { name: "P0, 2 rows" }));
    await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "P2" }));
    expect(onChange.mock.calls).toEqual([[["p2", "p0"]], [[]]]);
  });

  it("opens a field from its search with the right arrow, goes back with the left arrow or Escape, and closes on Escape", async () => {
    const onOpen = jest.fn();
    render(<Picker fields={[{ ...priority(), onOpen }]} />);
    const trigger = screen.getByRole("button", { name: "Filter" });
    await userEvent.click(trigger);
    await userEvent.keyboard("pri");
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    await screen.findByRole("searchbox", { name: "Search priority" });
    expect(onOpen).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(screen.queryByRole("searchbox", { name: "Search priority" })).toBeNull()
    );
    await userEvent.keyboard("{ArrowRight}");
    await screen.findByRole("searchbox", { name: "Search priority" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("searchbox", { name: "Search priority" })).toBeNull()
    );
    expect(screen.getByRole("searchbox", { name: "Search fields" })).toBeDefined();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it("says when no value matches the search", async () => {
    render(<Picker fields={[priority()]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    expect(screen.queryByText("No matching priority.")).toBeNull();
    await userEvent.type(await screen.findByRole("searchbox", { name: "Search priority" }), "zz");
    expect(await screen.findByText("No matching priority.")).toBeDefined();
  });

  it("says a field's error above its values", async () => {
    render(<Picker fields={[{ ...priority(), error: "Could not load the people list." }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Filter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Priority" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Could not load the people list.");
    expect(valueRows()).toEqual(["P02"]);
  });
});
