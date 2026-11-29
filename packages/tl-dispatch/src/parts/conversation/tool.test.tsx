import { describe, expect, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { mount } from "../../../tests/mount";
import { Tool } from "./tool";

describe("Tool", () => {
  test("LV-28 a tool call is folded, its title says what ran, and it opens to its arguments and result", async () => {
    mount(
      <Tool input='{ "path": "a.ts" }' name="read" output="text" state="done" summary="a.ts" />
    );
    const line = screen.getByRole("button", { name: "Ran read a.ts" });
    expect(line.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Input")).toBeNull();
    await userEvent.click(line);
    expect(screen.getByText("Input")).toBeDefined();
    expect(screen.getByText('{ "path": "a.ts" }')).toBeDefined();
    expect(screen.getByText("Output")).toBeDefined();
    expect(screen.getByText("text")).toBeDefined();
  });

  test("LV-28 the tool and its command are one muted mono run, the 44 px target a box around the line", () => {
    mount(<Tool input="{}" name="bash" output="ok" state="done" summary="bun test" />);
    const line = screen.getByRole("button", { name: "Ran bash bun test" });
    const code = line.querySelectorAll(".font-mono");
    expect([...code].map((run) => run.textContent)).toEqual(["bash bun test"]);
    expect(line.querySelector(".text-foreground")).toBeNull();
    expect(line.hasAttribute("data-hit-area")).toBe(true);
  });

  test("LV-28 its input and output are regions the keyboard can reach to scroll them", async () => {
    mount(
      <Tool input='{ "path": "a.ts" }' name="read" output="text" state="done" summary="a.ts" />
    );
    await userEvent.click(screen.getByRole("button", { name: "Ran read a.ts" }));
    for (const name of ["read input", "read output"]) {
      expect(screen.getByRole("region", { name }).tabIndex).toBe(0);
    }
  });

  test("LV-28 a running call says so and spins, with no result yet", () => {
    mount(<Tool input="{}" name="bash" state="running" summary="bun test" />);
    const line = screen.getByRole("button", { name: "Running bash bun test" });
    expect(line.querySelector('[data-slot="spinner"]')).not.toBeNull();
  });

  test("LV-29 a failed call is marked, in its title and its line, and opens to its error", async () => {
    mount(<Tool input="{}" name="bash" output="1 fail" state="failed" summary="bun test" />);
    const line = screen.getByRole("button", { name: "Failed to run bash bun test" });
    expect(line.querySelector('[data-slot="trace-line"]')?.getAttribute("data-status")).toBe(
      "error"
    );
    await userEvent.click(line);
    expect(screen.getByText("Error")).toBeDefined();
  });

  test("LV-30 a call with no arguments says so, not an empty block", async () => {
    mount(<Tool input="{}" name="status" output="clean" state="done" summary="" />);
    await userEvent.click(screen.getByRole("button", { name: /status/ }));
    expect(screen.getByText("(no arguments)")).toBeDefined();
  });
});
