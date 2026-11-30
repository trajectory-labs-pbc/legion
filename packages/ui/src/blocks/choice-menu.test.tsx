import { describe, expect, it, jest } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ChoiceMenu } from "#registry/legion/blocks/choice-menu";

const CHOICES = [
  { id: "tomorrow", label: "Tomorrow" },
  { id: "next-week", label: "Next week" },
];

describe("ChoiceMenu", () => {
  it("opens its choices in order, hands the picked one's id up, and keeps its words", async () => {
    const onPick = jest.fn();
    render(
      <ChoiceMenu choices={CHOICES} label="Snooze…" name="Snooze selected asks" onPick={onPick} />
    );
    const button = screen.getByRole("button", { name: "Snooze selected asks" });
    expect(button.textContent).toBe("Snooze…");
    await userEvent.click(button);
    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Tomorrow",
      "Next week",
    ]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Next week" }));
    expect(onPick.mock.calls).toEqual([["next-week"]]);
    expect(screen.getByRole("button", { name: "Snooze selected asks" }).textContent).toBe(
      "Snooze…"
    );
  });

  it("is named by its words when it is given no name", () => {
    render(<ChoiceMenu choices={CHOICES} label="Group" onPick={() => {}} />);
    expect(screen.getByRole("button", { name: "Group" })).toBeDefined();
  });
});
