import { describe, expect, test } from "bun:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { Reasoning } from "./reasoning";

/** The reasoning as a turn draws it: its Markdown reads references through the query client. */
function draw(text: string, thinking: boolean) {
  mount(
    <QueryClientProvider client={new QueryClient()}>
      <Reasoning text={text} thinking={thinking} />
    </QueryClientProvider>
  );
}

describe("Reasoning", () => {
  test("LV-27 while the turn writes it, it is open and muted, under Thinking", async () => {
    draw("The cache key holds the commit.", true);
    const line = screen.getByRole("button", { name: "Thinking" });
    expect(line.getAttribute("aria-expanded")).toBe("true");
    expect(line.querySelector('[data-slot="spinner"]')).not.toBeNull();
    // Markdown draws off the main thread, so the words land a moment later.
    await screen.findByText("The cache key holds the commit.");
    const text = screen.getByTestId("agent-reasoning");
    expect(text.className).toContain("text-muted-foreground");
  });

  test("LV-27 once written it is Thought, folded, and opens to the text", async () => {
    draw("The cache key holds the commit.", false);
    const line = screen.getByRole("button", { name: "Thought" });
    expect(line.getAttribute("aria-expanded")).toBe("false");
    // Below 1280 px the finger's 44 px is a box around the 28 px line, not its height.
    expect(line.hasAttribute("data-hit-area")).toBe(true);
    await userEvent.click(line);
    expect(await screen.findByText("The cache key holds the commit.")).toBeDefined();
  });

  test("LV-27 before any text, it is the line alone", () => {
    draw("", true);
    expect(screen.getByText("Thinking")).toBeDefined();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
