import { describe, expect, test } from "bun:test";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { tooltipOf } from "../../../tests/react";
import { ComposerHelp, HELP_LABEL } from "./composer-help";

const SOON = { timeout: 2_000 };
const HINT = "Type @ for an agent.";

async function openHelp() {
  mount(
    <>
      <ComposerHelp hint={HINT} />
      <p>Outside</p>
    </>
  );
  const button = screen.getByRole("button", { name: "What the message box does" });
  await userEvent.click(button);
  return { button, panel: await screen.findByRole("dialog", { name: "The message box" }) };
}

describe("ComposerHelp", () => {
  test("LV-63 the help button draws an icon, and its tooltip says what it opens", async () => {
    mount(<ComposerHelp hint={HINT} />);
    const button = screen.getByRole("button", { name: HELP_LABEL });
    expect(button.textContent).toBe("");
    expect(button.querySelector("svg.lucide")).not.toBeNull();
    expect(button.hasAttribute("title")).toBe(false);
    expect((await tooltipOf(button)).text).toBe(HELP_LABEL);
  });

  test("LV-63 the question mark says how the pickers open, what ! does, where / runs, and what is kept", async () => {
    const { panel } = await openHelp();
    const items = [...panel.querySelectorAll("li")].map((item) =>
      item.textContent?.replace(/\s+/gu, " ")
    );
    expect(items).toEqual([
      HINT,
      "! at the start of a message runs the rest as a shell command in this session, and its output lands in the conversation. The command runs in the session's own working directory, the one the row under the message box shows. A BTW runs nothing: the session answers it.",
      "/ at the start of a message runs one of the session's own commands, at the session itself. A command runs nowhere else.",
      "Live from the session: its turns are relayed while this page is open and are not stored. Messages sent to it through Dispatch, and its Dispatch replies, are kept.",
    ]);
  });

  test("LV-56 the panel says why the session offers less than both pickers, after the hint", async () => {
    mount(
      <ComposerHelp hint={HINT} notice="This session switches its model only at its terminal." />
    );
    await userEvent.click(screen.getByRole("button", { name: HELP_LABEL }));
    const panel = await screen.findByRole("dialog", { name: "The message box" });
    const items = [...panel.querySelectorAll("li")].map((item) => item.textContent);
    expect(items.slice(0, 2)).toEqual([
      HINT,
      "This session switches its model only at its terminal.",
    ]);
  });

  test("LV-63 Escape closes the panel and puts the focus back on the question mark", async () => {
    const { button } = await openHelp();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SOON);
    expect(document.activeElement).toBe(button);
  });

  test("LV-63 a press outside closes the panel", async () => {
    await openHelp();
    await userEvent.click(screen.getByText("Outside"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), SOON);
  });
});
