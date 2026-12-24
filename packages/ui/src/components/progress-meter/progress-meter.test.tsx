import { describe, expect, it } from "bun:test";
import { render } from "@testing-library/react";

import { ProgressMeter } from "./progress-meter";

const parts = (container: HTMLElement) =>
  [...container.querySelectorAll("rect")].map((part) => [
    part.getAttribute("x") ?? "0",
    part.getAttribute("width"),
  ]);

describe("ProgressMeter", () => {
  it("says what is done of the set, and draws the done part before the part under way", () => {
    const { container } = render(<ProgressMeter active={1} done={2} total={4} />);
    expect(container.textContent).toBe("2 of 4 done");
    expect(parts(container)).toEqual([
      ["0", "2"],
      ["2", "1"],
    ]);
  });

  it("draws nothing for an empty set", () => {
    const { container } = render(<ProgressMeter done={0} total={0} />);
    expect(container.childElementCount).toBe(0);
  });
});
