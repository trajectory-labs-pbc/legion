import { describe, expect, it, mock } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { DayPicker } from "./day-picker";

async function open(value: string | null) {
  const onPick = mock((_day: string | null) => {});
  render(
    <DayPicker label="Due date" onPick={onPick} value={value}>
      {value ?? "Add due date"}
    </DayPicker>
  );
  await userEvent.click(screen.getByRole("button"));
  return { field: await screen.findByLabelText("Due date"), onPick };
}

describe("DayPicker", () => {
  it("saves nothing while a day is typed, and the day once on Set", async () => {
    const { field, onPick } = await open(null);
    fireEvent.change(field, { target: { value: "0002-10-14" } });
    fireEvent.change(field, { target: { value: "2026-10-14" } });
    expect(onPick).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Set" }));
    expect(onPick.mock.calls).toEqual([["2026-10-14"]]);
  });

  it("saves nothing on Escape", async () => {
    const { field, onPick } = await open("2026-10-14");
    fireEvent.change(field, { target: { value: "2026-11-01" } });
    await userEvent.keyboard("{Escape}");
    expect(onPick).not.toHaveBeenCalled();
  });

  it("is named by the day as it reads", async () => {
    render(
      <DayPicker label="Due date" onPick={() => {}} value="2031-10-14">
        Oct 14, 2031
      </DayPicker>
    );
    expect(screen.getByRole("button", { name: "Due date: Oct 14, 2031" })).toBeDefined();
  });

  it("clears the day", async () => {
    const { onPick } = await open("2026-10-14");
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onPick.mock.calls).toEqual([[null]]);
  });
});
