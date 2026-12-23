import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ValuesPicker } from "./values-picker";

async function open() {
  const onSave = mock((_values: string[]) => {});
  render(
    <ValuesPicker label="Labels" onSave={onSave} options={["api", "web"]} values={["api"]}>
      api
    </ValuesPicker>
  );
  await userEvent.click(screen.getByRole("combobox", { name: "Labels: api" }));
  await screen.findAllByRole("option");
  return onSave;
}

describe("ValuesPicker", () => {
  it("saves the whole set once, as it closes", async () => {
    const onSave = await open();
    await userEvent.click(screen.getByRole("option", { name: "web" }));
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onSave.mock.calls).toEqual([[["api", "web"]]]);
  });

  it("offers words no value has as a new value", async () => {
    const onSave = await open();
    await userEvent.type(screen.getByPlaceholderText("Labels…"), "ios");
    await userEvent.click(await screen.findByRole("option", { name: "Create “ios”" }));
    await userEvent.keyboard("{Escape}");
    expect(onSave.mock.calls).toEqual([[["api", "ios"]]]);
  });

  it("saves nothing when the set is as it was", async () => {
    const onSave = await open();
    await userEvent.keyboard("{Escape}");
    expect(onSave).not.toHaveBeenCalled();
  });
});
