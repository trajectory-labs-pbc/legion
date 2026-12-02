import { afterEach, describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Flagged } from "@/parts/flags";
import { useFlags } from "@/stores/flags";
import { render } from "../../tests/react";
import { FlagsDialog } from "./flags-dialog";

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

describe("the Flags dialog", () => {
  test("lists each flag with what it changes, and its switch turns the flag's view on and off", async () => {
    mounted.push(
      render(
        <>
          <FlagsDialog onOpenChange={() => {}} open />
          <Flagged fallback={<p>Upstream's Inbox</p>} flag="new-inbox">
            <p>The new Inbox</p>
          </Flagged>
        </>
      )
    );
    const flag = screen.getByRole("switch", { name: "New Inbox" });
    expect(screen.getByText("The rebuilt Inbox in place of upstream's.")).toBeDefined();
    expect(flag.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Upstream's Inbox")).toBeDefined();

    await userEvent.click(flag);
    expect(useFlags.getState().set["new-inbox"]).toBe(true);
    expect(flag.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("The new Inbox")).toBeDefined();
    expect(screen.queryByText("Upstream's Inbox")).toBeNull();

    await userEvent.click(flag);
    expect(useFlags.getState().set["new-inbox"]).toBe(false);
    expect(screen.getByText("Upstream's Inbox")).toBeDefined();
  });
});
