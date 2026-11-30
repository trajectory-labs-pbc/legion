import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { Meter } from "#registry/legion/ui/meter";

const filled = () => screen.getByRole("progressbar").querySelector("rect");

describe("Meter", () => {
  it("is a progress bar named by its label, filled to the share of the whole", () => {
    render(<Meter aria-label="8 of 17 done" max={17} value={8} />);
    const meter = screen.getByRole("progressbar", { name: "8 of 17 done" });
    expect(meter.getAttribute("aria-valuenow")).toBe("8");
    expect(meter.getAttribute("aria-valuemax")).toBe("17");
    expect(meter.getAttribute("class")).toContain("bg-track");
    expect(filled()?.getAttribute("width")).toBe("47");
    expect(filled()?.getAttribute("class")).toContain("fill-foreground");
  });

  it("is empty when the whole is nothing, and never fills past the whole", () => {
    const { rerender } = render(<Meter aria-label="0 of 0 done" max={0} value={0} />);
    expect(filled()?.getAttribute("width")).toBe("0");
    rerender(<Meter aria-label="Over" max={10} value={12} />);
    expect(filled()?.getAttribute("width")).toBe("100");
  });

  it("paints the filled part in danger near the limit", () => {
    render(<Meter aria-label="Context used" max={100} tone="danger" value={92} />);
    expect(filled()?.getAttribute("class")).toContain("fill-danger");
  });
});
