import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { Pane } from "#registry/legion/blocks/pane";
import { Heading, HeadingSection } from "#registry/legion/ui/heading";

describe("Pane", () => {
  it("draws the bar with its context and Close at the right, the title as an h2, then the body", () => {
    render(
      // Inside a page section, the pane's title still ranks as an h2 and its body's headings under it.
      <HeadingSection>
        <Pane
          aria-label="Peek"
          close={<button type="button">Close</button>}
          context="AB-1"
          properties={<dl aria-label="Properties" />}
          title="Ship the release"
        >
          <Heading size="section">Spec</Heading>
        </Pane>
      </HeadingSection>
    );
    const pane = screen.getByRole("region", { name: "Peek" });
    expect(pane.className.split(" ")).toEqual(
      expect.arrayContaining(["bg-card", "border-l", "border-border"])
    );
    expect(pane.className).not.toMatch(/\bshadow-/);
    expect(screen.getByRole("heading", { level: 2, name: "Ship the release" })).toBeDefined();
    expect(screen.getByRole("heading", { level: 3, name: "Spec" })).toBeDefined();
    const bar = screen.getByRole("button", { name: "Close" }).closest("div")?.parentElement;
    expect(bar?.className).toContain("px-gutter");
    expect(bar?.textContent).toBe("AB-1Close");
    expect(pane.querySelector("[data-slot=pane-body]")?.className).toContain("overflow-y-auto");
    expect(pane.querySelector("[data-slot=pane-foot]")).toBeNull();
  });

  it("holds its body in the one text box on the gutter, not centred", () => {
    render(
      <Pane close={null} title="Ship the release">
        <p>Spec</p>
      </Pane>
    );
    const text = screen.getByText("Spec").parentElement;
    expect(text?.getAttribute("data-slot")).toBe("pane-text");
    const names = text?.className.split(" ") ?? [];
    expect(names).toEqual(expect.arrayContaining(["px-gutter", "*:max-w-180"]));
    expect(names).not.toContain("*:mx-auto");
  });

  it("sets its text at the body's foot with textAtFoot, and at its top without", () => {
    const { rerender } = render(
      <Pane close={null} textAtFoot title="Release planner">
        <p>Last turn</p>
      </Pane>
    );
    const text = () => screen.getByText("Last turn").parentElement?.className.split(" ") ?? [];
    expect(text()).toEqual(expect.arrayContaining(["flex-1", "justify-end"]));
    rerender(
      <Pane close={null} title="Release planner">
        <p>Last turn</p>
      </Pane>
    );
    expect(text()).not.toContain("justify-end");
  });

  it("draws a 44 px foot bar with a line above it only when it has a foot", () => {
    render(
      <Pane close={null} foot={<button type="button">Answer</button>} title="Which release path?" />
    );
    const foot = screen.getByRole("button", { name: "Answer" }).parentElement;
    expect(foot?.getAttribute("data-slot")).toBe("pane-foot");
    expect(foot?.className.split(" ")).toEqual(expect.arrayContaining(["h-11", "border-t"]));
  });
});
