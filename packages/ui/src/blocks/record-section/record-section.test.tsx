import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { Heading } from "#registry/legion/ui/heading";
import { RecordSection } from "./record-section";

describe("RecordSection", () => {
  it("is a region named by its title, with its sum and its controls beside the title", () => {
    render(
      <RecordSection end={<button type="button">Add</button>} meta="2 of 7" title="Sub-issues">
        Rows
      </RecordSection>
    );
    const region = screen.getByRole("region", { name: "Sub-issues" });
    expect(region.textContent).toBe("Sub-issues2 of 7AddRows");
  });

  it("ranks a heading in its body under its title", () => {
    render(
      <RecordSection title="Spec">
        <Heading size="label">Scope</Heading>
      </RecordSection>
    );
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe("Spec");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Scope");
  });
});
