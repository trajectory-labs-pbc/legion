import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { RecordSkeleton } from "./record-skeleton";

const boxes = (container: HTMLElement) => container.querySelectorAll("[data-slot=skeleton]").length;

describe("RecordSkeleton", () => {
  it("ES4 shows the record's frame and its breadcrumb at once, and boxes once the wait is long", () => {
    const skeleton = (long: boolean) => (
      <RecordSkeleton boxes={long} breadcrumb="ACME-1" label="Loading ACME-1" />
    );
    const { container, rerender } = render(skeleton(false));
    expect(screen.getByText("ACME-1")).toBeDefined();
    expect(screen.getByRole("heading", { level: 1, name: "Loading ACME-1" })).toBeDefined();
    expect(container.querySelector("[aria-busy=true]")).not.toBeNull();
    expect(boxes(container)).toBe(0);
    rerender(skeleton(true));
    expect(boxes(container)).toBeGreaterThan(0);
  });
});
