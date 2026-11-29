import { describe, expect, mock, test } from "bun:test";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CornerDownRightIcon } from "lucide-react";

import { mount } from "../../../tests/mount";
import { tooltipOf } from "../../../tests/react";
import { HELD_TEXT, PickerMenu } from "./picker-menu";

const MODES = [
  {
    label: "Deliver as",
    options: [
      { value: "steer", label: "Send" },
      { value: "btw", label: "BTW" },
    ],
  },
] as const;

const MODELS = [
  { label: undefined, options: [{ value: "local-model", label: "local-model" }] },
  {
    label: "anthropic",
    options: [
      { value: "anthropic/opus", label: "anthropic/opus" },
      { value: "anthropic/sonnet", label: "anthropic/sonnet" },
    ],
  },
  { label: "openai", options: [{ value: "openai/gpt", label: "openai/gpt" }] },
];

describe("PickerMenu", () => {
  test("LV-53 its tooltip names what the picker sets", async () => {
    mount(
      <PickerMenu
        groups={MODELS}
        name="Thinking level"
        onPick={() => undefined}
        value="anthropic/opus"
      />
    );
    expect((await tooltipOf(screen.getByText("anthropic/opus"))).text).toBe("Thinking level");
  });

  test("LV-36 its trigger names the mode a send goes in, and its menu lists only the modes offered", async () => {
    mount(
      <PickerMenu groups={MODES} name="Delivery mode" onPick={() => undefined} value="steer" />
    );
    await userEvent.click(screen.getByRole("button", { name: "Delivery mode: Send" }));
    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual(["Send", "BTW"]);
    expect(items[0]?.getAttribute("aria-checked")).toBe("true");
  });

  test("LV-36 its trigger leads with the glyph it is given, before the value and the chevron", () => {
    mount(
      <PickerMenu
        groups={MODES}
        icon={CornerDownRightIcon}
        name="Delivery mode"
        onPick={() => undefined}
        value="steer"
      />
    );
    const trigger = screen.getByRole("button", { name: "Delivery mode: Send" });
    const svgs = [...trigger.querySelectorAll("svg")].map((svg) => svg.getAttribute("class"));
    expect(trigger.firstElementChild?.matches("svg.lucide-corner-down-right")).toBe(true);
    expect(svgs).toHaveLength(2);
    expect(svgs[1]).toContain("lucide-chevron-down");
  });

  test("LV-52 a quiet picker is a small muted trigger, the value alone with no chevron", () => {
    mount(
      <PickerMenu
        groups={MODELS}
        name="Model"
        onPick={() => undefined}
        quiet
        value="anthropic/opus"
      />
    );
    const trigger = screen.getByRole("button", { name: "Model: anthropic/opus" });
    expect(trigger.getAttribute("data-size")).toBe("xs");
    expect(trigger.className.split(" ")).toContain("text-muted-foreground");
    expect(trigger.querySelector("svg")).toBeNull();
  });

  test("LV-36 picking a mode hands it to the composer", async () => {
    const onPick = mock((_mode: string) => undefined);
    mount(<PickerMenu groups={MODES} name="Delivery mode" onPick={onPick} value="steer" />);
    await userEvent.click(screen.getByRole("button", { name: "Delivery mode: Send" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
    expect(onPick).toHaveBeenCalledWith("btw");
  });

  test("LV-53 the model menu groups the models under their providers, and a pick hands one on", async () => {
    const onPick = mock((_model: string) => undefined);
    mount(<PickerMenu groups={MODELS} name="Model" onPick={onPick} value="anthropic/opus" />);
    await userEvent.click(screen.getByRole("button", { name: "Model: anthropic/opus" }));
    const models = (provider: string) =>
      within(screen.getByRole("group", { name: provider }))
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent);
    expect(await screen.findByRole("menu")).not.toHaveAccessibleDescription();
    expect(screen.queryByText(HELD_TEXT)).toBeNull();
    expect(models("anthropic")).toEqual(["anthropic/opus", "anthropic/sonnet"]);
    expect(models("openai")).toEqual(["openai/gpt"]);
    // An id no provider names stands first, under no heading.
    expect(screen.getAllByRole("menuitemradio")[0]?.textContent).toBe("local-model");
    await userEvent.click(screen.getByRole("menuitemradio", { name: "openai/gpt" }));
    expect(onPick).toHaveBeenCalledWith("openai/gpt");
  });

  test("LV-53 picking the value already in force sends no switch", async () => {
    const onPick = mock((_model: string) => undefined);
    mount(<PickerMenu groups={MODELS} name="Model" onPick={onPick} value="anthropic/opus" />);
    await userEvent.click(screen.getByRole("button", { name: "Model: anthropic/opus" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "anthropic/opus" }));
    expect(onPick).not.toHaveBeenCalled();
  });

  test("LV-54 while a switch is out the menu opens, says why, and takes no pick", async () => {
    const onPick = mock((_model: string) => undefined);
    mount(<PickerMenu groups={MODELS} held name="Model" onPick={onPick} value="anthropic/opus" />);
    await userEvent.click(screen.getByRole("button", { name: "Model: anthropic/opus" }));
    expect(await screen.findByRole("menu")).toHaveAccessibleDescription(HELD_TEXT);
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "openai/gpt" }));
    expect(onPick).not.toHaveBeenCalled();
  });

  test("LV-58 the arrows step through the values, Enter picks, and Escape leaves with no change", async () => {
    const onPick = mock((_model: string) => undefined);
    mount(<PickerMenu groups={MODELS} name="Model" onPick={onPick} value="local-model" />);
    const trigger = screen.getByRole("button", { name: "Model: local-model" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("menu");
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(onPick).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("menu");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("local-model"));
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("anthropic/opus");
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledWith("anthropic/opus");
  });

  test("LV-52 the trigger says what is in force before any value is", () => {
    mount(
      <PickerMenu
        empty="model default"
        groups={[{ label: undefined, options: [{ value: "high", label: "high" }] }]}
        name="Thinking level"
        onPick={() => undefined}
        value={undefined}
      />
    );
    expect(screen.getByRole("button", { name: "Thinking level: model default" })).toBeDefined();
  });
});
