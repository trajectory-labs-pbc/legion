import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { Meter } from "#registry/legion/ui/meter";

describe("Meter", () => {
  it("is a progress bar named by its label, filled to the share of the whole", () => {
    render(<Meter aria-label="8 of 17 done" max={17} value={8} />);
    const meter = screen.getByRole("progressbar", { name: "8 of 17 done" });
    expect(meter.getAttribute("aria-valuenow")).toBe("8");
    expect(meter.getAttribute("aria-valuemax")).toBe("17");
    expect(meter.className).toContain("bg-track");
    const filled = meter.firstElementChild;
    expect(filled instanceof HTMLElement ? filled.style.width : "").toBe("47%");
    expect(filled?.className).toContain("bg-foreground");
  });

  it("is empty when the whole is nothing", () => {
    render(<Meter aria-label="0 of 0 done" max={0} value={0} />);
    const filled = screen.getByRole("progressbar").firstElementChild;
    expect(filled instanceof HTMLElement ? filled.style.width : "").toBe("0%");
  });

  it("paints the filled part in danger near the limit", () => {
    render(<Meter aria-label="Context used" max={100} tone="danger" value={92} />);
    expect(screen.getByRole("progressbar").firstElementChild?.className).toContain("bg-danger");
  });
});
