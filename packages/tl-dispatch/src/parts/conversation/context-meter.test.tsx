import { describe, expect, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { ContextMeter } from "./context-meter";

const SOON = { timeout: 2_000 };

const FILLING = {
  share: 34,
  figures: "68,000 of 200,000 tokens",
  near: false,
  advice: "When it is nearly full the session drops its oldest turns.",
};

describe("ContextMeter", () => {
  test("LV-62 the share of the window opens a panel of the tokens, the window and a bar", async () => {
    mount(<ContextMeter {...FILLING} />);
    const meter = screen.getByRole("button", { name: "Context window, 34 percent used" });
    expect(meter.textContent).toBe("34% context");
    await userEvent.click(meter);
    const panel = await screen.findByRole("dialog", { name: "Context window" });
    expect(panel.textContent).toContain("68,000 of 200,000 tokens · 34%");
    expect(panel.textContent).toContain("When it is nearly full");
    expect(
      screen.getByRole("progressbar", { name: "Context used" }).getAttribute("aria-valuenow")
    ).toBe("34");
  });

  test("LV-62 a nearly full window is drawn in the warning colour", () => {
    mount(<ContextMeter {...FILLING} near={true} share={85} />);
    expect(
      screen.getByRole("button", { name: "Context window, 85 percent used" }).className
    ).toContain("text-warning");
  });

  test("LV-62 Escape closes the panel", async () => {
    mount(<ContextMeter {...FILLING} />);
    await userEvent.click(screen.getByRole("button", { name: "Context window, 34 percent used" }));
    await screen.findByRole("dialog", { name: "Context window" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SOON);
  });
});
