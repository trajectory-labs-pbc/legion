import { describe, expect, test } from "bun:test";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Context } from "./context";

describe("Context", () => {
  test("LV-62 the ring names the share, and its card the tokens, the window and a bar", async () => {
    render(<Context contextWindow={200_000} share={34} tokens={68_000} />);
    const ring = screen.getByRole("button", { name: "Context window, 34 percent used" });
    expect(ring.textContent).toBe("34%");
    await userEvent.tab();
    expect(document.activeElement).toBe(ring);
    const card = await screen.findByTestId("session-context-panel");
    expect(card.textContent).toContain("68,000 of 200,000 tokens");
    expect(card.textContent).toContain("When it is nearly full");
    expect(
      screen.getByRole("progressbar", { name: "Context used" }).getAttribute("aria-valuenow")
    ).toBe("34");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByTestId("session-context-panel")).toBeNull());
  });

  test("LV-62 from 80 percent the ring warns, and the card says the window is nearly full", async () => {
    render(<Context contextWindow={200_000} share={80} tokens={160_000} />);
    const ring = screen.getByRole("button", { name: "Context window, 80 percent used" });
    expect(within(ring).getByText("80%").className).toContain("text-danger");
    expect(ring.querySelector("path")?.getAttribute("class")).toBe("stroke-danger");
    await userEvent.tab();
    expect((await screen.findByTestId("session-context-panel")).textContent).toContain(
      "This window is nearly full."
    );
  });
});
