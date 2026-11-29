import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TerminalIcon } from "lucide-react";

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "#registry/legion/ui/trace";

describe("Trace", () => {
  it("a line alone is text, not a tab stop, and its icon is not read", async () => {
    render(
      <>
        <Trace>
          <TraceLine>
            <TraceIcon>
              <TerminalIcon />
            </TraceIcon>
            <TraceTitle>Ran bun test</TraceTitle>
            <TraceDescription>2 s</TraceDescription>
          </TraceLine>
        </Trace>
        <button type="button">After</button>
      </>
    );
    expect(screen.getByText("Ran bun test")).toBeDefined();
    expect(document.querySelector('[data-slot="trace-icon"]')?.getAttribute("aria-hidden")).toBe(
      "true"
    );
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" }));
  });

  it("a running line shows a spinner after it, hidden from assistive tech", () => {
    render(
      <TraceLine status="running">
        <TraceTitle>Running bun test</TraceTitle>
      </TraceLine>
    );
    const spinner = document.querySelector('[data-slot="spinner"]');
    expect(spinner).not.toBeNull();
    expect(spinner?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a collapsible line is a button named by its title, and opens to its detail", async () => {
    render(
      <Trace>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>
            <TraceLine>
              <TraceTitle>Ran node --version</TraceTitle>
            </TraceLine>
          </TraceCollapsibleTrigger>
          <TraceCollapsibleContent>v24.18.0</TraceCollapsibleContent>
        </TraceCollapsible>
      </Trace>
    );
    const trigger = screen.getByRole("button", { name: "Ran node --version" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("v24.18.0")).toBeNull();
    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("v24.18.0")).toBeDefined();
  });

  it("the trigger is a 28 px row that a larger target can sit around", () => {
    render(
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceTitle>Read a.ts</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
      </TraceCollapsible>
    );
    const classes = screen.getByRole("button").className.split(" ");
    expect(classes).toEqual(expect.arrayContaining(["h-7", "relative"]));
  });

  it("the trigger takes the trace's width, its fold mark after the line, and its hover fills the line in the highlight's shape", () => {
    render(
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceTitle>Read a.ts</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
      </TraceCollapsible>
    );
    const trigger = screen.getByRole("button");
    // The line, and so its icon, comes first, on the text's edge; the fold mark follows it.
    expect(trigger.firstElementChild?.getAttribute("data-slot")).toBe("trace-line");
    expect(trigger.lastElementChild?.querySelector("svg")).not.toBeNull();
    const classes = trigger.className.split(" ");
    expect(classes).toEqual(
      expect.arrayContaining([
        "self-stretch",
        "hover:bg-secondary",
        "rounded-md",
        "-mx-1.5",
        "px-1.5",
      ])
    );
    expect(classes).not.toContain("self-start");
    expect(trigger.parentElement?.className.split(" ")).toContain("w-full");
  });
});
