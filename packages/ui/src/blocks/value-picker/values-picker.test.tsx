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

  it("says why the values to offer are missing, beside those it holds", async () => {
    render(
      <ValuesPicker
        error="Could not load the labels."
        label="Labels"
        onSave={() => {}}
        options={[]}
        values={["api"]}
      >
        api
      </ValuesPicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Labels: api" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Could not load the labels.");
    expect(screen.getByRole("option", { name: "api" })).toBeDefined();
  });

  it("saves nothing when the set is as it was", async () => {
    const onSave = await open();
    await userEvent.keyboard("{Escape}");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("takes no value past the most it holds until one comes out", async () => {
    const onSave = mock((_values: string[]) => {});
    render(
      <ValuesPicker
        label="Labels"
        maxCount={2}
        onSave={onSave}
        options={["api", "web", "ios"]}
        values={["api", "web"]}
      >
        api, web
      </ValuesPicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Labels: api, web" }));
    await screen.findByText(/^2 at most/);
    await userEvent.type(screen.getByPlaceholderText("Labels…"), "ios{Enter}");
    await userEvent.clear(screen.getByPlaceholderText("Labels…"));
    await userEvent.click(await screen.findByRole("option", { name: "web" }));
    expect(screen.queryByText(/at most/)).toBeNull();
    await userEvent.click(screen.getByRole("option", { name: "ios" }));
    await userEvent.keyboard("{Escape}");
    expect(onSave.mock.calls).toEqual([[["api", "ios"]]]);
  });

  it("offers once a value that others write in another case", async () => {
    render(
      <ValuesPicker label="Labels" onSave={() => {}} options={["API", "web"]} values={["api"]}>
        api
      </ValuesPicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Labels: api" }));
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["api", "web"]);
  });

  it("keeps a new value chosen when the options come later in another case", async () => {
    const picker = (options: string[]) => (
      <ValuesPicker label="Labels" onSave={() => {}} options={options} values={["api"]}>
        api
      </ValuesPicker>
    );
    const { rerender } = render(picker([]));
    await userEvent.click(screen.getByRole("combobox", { name: "Labels: api" }));
    await userEvent.type(screen.getByPlaceholderText("Labels…"), "Web");
    await userEvent.click(await screen.findByRole("option", { name: "Create “Web”" }));
    rerender(picker(["web"]));
    const option = await screen.findByRole("option", { name: "Web" });
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("option", { name: "web" })).toBeNull();
  });

  it("does not count the one value it may hold beside the most", async () => {
    render(
      <ValuesPicker
        label="Labels"
        maxCount={1}
        onSave={() => {}}
        options={["web"]}
        uncounted="api"
        values={["api"]}
      >
        api
      </ValuesPicker>
    );
    await userEvent.click(screen.getByRole("combobox", { name: "Labels: api" }));
    await userEvent.click(await screen.findByRole("option", { name: "web" }));
    await screen.findByText(/^1 at most/);
  });
});
