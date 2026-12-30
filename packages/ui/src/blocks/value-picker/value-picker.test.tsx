import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ValuePicker } from "./value-picker";

const OPTIONS = [
  { label: "Todo", value: "todo" },
  { label: "In progress", value: "in_progress" },
  { label: "Done", value: "done" },
];

function picker(onPick: (value: string) => void, disabled = false) {
  return render(
    <ValuePicker disabled={disabled} label="Status" onPick={onPick} options={OPTIONS} value="todo">
      Todo
    </ValuePicker>
  );
}

describe("ValuePicker", () => {
  it("is a button named by the property and its value, and offers each value with the current one checked", async () => {
    picker(() => {});
    await userEvent.click(screen.getByRole("combobox", { name: "Status: Todo" }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Todo", "In progress", "Done"]);
    expect(options.map((option) => option.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
  });

  it("picks what typing leaves, once, and never the value it holds", async () => {
    const onPick = mock((_value: string) => {});
    picker(onPick);
    await userEvent.click(screen.getByRole("combobox", { name: "Status: Todo" }));
    await userEvent.type(await screen.findByPlaceholderText("Status…"), "prog{Enter}");
    expect(onPick.mock.calls).toEqual([["in_progress"]]);
  });

  it("takes a pick of an inherited value, which it does not check, as the record's own", async () => {
    const onPick = mock((_value: string) => {});
    render(
      <ValuePicker
        inherited
        label="Status"
        onPick={onPick}
        options={OPTIONS}
        value="todo"
        valueText="Todo from ACME-1"
      >
        Todo from ACME-1
      </ValuePicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Status: Todo from ACME-1" }));
    const own = await screen.findByRole("option", { name: "Todo" });
    expect(own.getAttribute("aria-selected")).toBe("false");
    await userEvent.click(own);
    expect(onPick.mock.calls).toEqual([["todo"]]);
  });

  it("picks null, which is a value like any other", async () => {
    const onPick = mock((_value: 0 | null) => {});
    const options = [
      { label: "P0", value: 0 as const },
      { label: "No priority", value: null },
    ];
    render(
      <ValuePicker label="Priority" onPick={onPick} options={options} value={0}>
        P0
      </ValuePicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Priority: P0" }));
    await userEvent.click(await screen.findByRole("option", { name: "No priority" }));
    expect(onPick.mock.calls).toEqual([[null]]);
  });

  it("opens nothing while disabled", async () => {
    picker(() => {}, true);
    await userEvent.click(screen.getByRole("combobox", { name: "Status: Todo" }));
    expect(screen.queryByRole("option")).toBeNull();
  });
});
