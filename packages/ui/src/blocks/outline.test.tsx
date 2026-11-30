import { describe, expect, it, mock } from "bun:test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Outline } from "#registry/legion/blocks/outline";

const ITEMS = [
  { id: "install", label: "Install", level: 2 },
  { id: "build", label: "Build", level: 3 },
  { id: "usage", label: "Usage", level: 2 },
] as const;

const noop = () => {};

describe("Outline", () => {
  it("lists the headings in order under On this page, a level-3 heading set in under its section", () => {
    render(<Outline items={ITEMS} onPick={noop} />);
    const nav = screen.getByRole("navigation", { name: "Outline" });
    expect(nav.firstElementChild?.textContent).toBe("On this page");
    const entries = screen.getAllByRole("button");
    expect(entries.map((entry) => entry.textContent)).toEqual(["Install", "Build", "Usage"]);
    expect(entries.map((entry) => entry.className.split(" ").includes("ps-6"))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("marks the section in view, in the foreground; the others are muted", () => {
    render(<Outline current="build" items={ITEMS} onPick={noop} />);
    const [install, build] = screen.getAllByRole("button");
    expect(build?.getAttribute("aria-current")).toBe("location");
    expect(build?.className.split(" ")).not.toContain("text-muted-foreground");
    expect(install?.getAttribute("aria-current")).toBeNull();
    expect(install?.className.split(" ")).toEqual(
      expect.arrayContaining(["text-muted-foreground", "font-normal"])
    );
  });

  it("asks for the heading a click picks", async () => {
    const onPick = mock((_id: string) => {});
    render(<Outline items={ITEMS} onPick={onPick} />);
    await userEvent.click(screen.getByRole("button", { name: "Usage" }));
    expect(onPick.mock.calls).toEqual([["usage"]]);
  });
});
