import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { DeliveryModePicker } from "./delivery-mode-picker";

const MODES = [
  { value: "steer", label: "Send" },
  { value: "btw", label: "BTW" },
] as const;

describe("DeliveryModePicker", () => {
  test("LV-36 its trigger names the mode a send goes in, and its menu lists only the modes offered", async () => {
    mount(<DeliveryModePicker mode="steer" modes={MODES} onPick={() => undefined} />);
    const trigger = screen.getByRole("button", { name: "Delivery mode: Send" });
    await userEvent.click(trigger);
    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual(["Send", "BTW"]);
    expect(items[0]?.getAttribute("aria-checked")).toBe("true");
  });

  test("LV-36 picking a mode hands it to the composer", async () => {
    const onPick = mock((_mode: string) => undefined);
    mount(<DeliveryModePicker mode="steer" modes={MODES} onPick={onPick} />);
    await userEvent.click(screen.getByRole("button", { name: "Delivery mode: Send" }));
    await userEvent.click(await screen.findByRole("menuitemradio", { name: "BTW" }));
    expect(onPick).toHaveBeenCalledWith("btw");
  });
});
