import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { ScrollBody } from "#registry/legion/ui/scroll-body";

describe("ScrollBody", () => {
  it("is a region named by its label that takes the height left and scrolls on the gutter", () => {
    render(<ScrollBody aria-label="Issues">rows</ScrollBody>);
    const body = screen.getByRole("region", { name: "Issues" });
    expect(body.textContent).toBe("rows");
    for (const token of ["min-h-0", "flex-1", "overflow-y-auto", "px-gutter", "py-3"]) {
      expect(body.className).toContain(token);
    }
  });

  it("takes a caller's spacing over its own", () => {
    render(<ScrollBody aria-label="Settings" className="py-6" />);
    const classes = screen.getByRole("region").className.split(" ");
    expect(classes).toContain("py-6");
    expect(classes).not.toContain("py-3");
  });
});
