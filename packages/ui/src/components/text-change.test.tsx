import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { TextChange } from "#registry/legion/ui/text-change";

describe("TextChange", () => {
  it("strikes out the removed words over the added ones, and clamps both when asked", () => {
    const { rerender } = render(<TextChange added="fast" removed="quick" />);
    const removed = screen.getByText("quick");
    const added = screen.getByText("fast");
    expect(removed.tagName).toBe("DEL");
    expect(added.tagName).toBe("INS");
    expect(removed.compareDocumentPosition(added) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(removed.className).not.toContain("line-clamp-2");
    rerender(<TextChange added="fast" clamp removed="quick" />);
    expect(screen.getByText("quick").className).toContain("line-clamp-2");
    expect(screen.getByText("fast").className).toContain("line-clamp-2");
  });
});
