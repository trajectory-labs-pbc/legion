import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { ThreadByline, ThreadItem, ThreadQuote } from "#registry/legion/blocks/thread";

describe("ThreadItem", () => {
  it("is quiet at rest and takes the selected row's colour while active", () => {
    const { rerender } = render(<ThreadItem aria-label="Thread">Words</ThreadItem>);
    const thread = screen.getByRole("article", { name: "Thread" });
    expect(thread.className).not.toContain("bg-row-selected");
    expect(thread.className).not.toContain("border");
    rerender(
      <ThreadItem active aria-label="Thread">
        Words
      </ThreadItem>
    );
    expect(screen.getByRole("article", { name: "Thread" }).className).toContain("bg-row-selected");
  });
});

describe("ThreadQuote", () => {
  it("is muted text set in from the edge with no line beside it", () => {
    render(<ThreadQuote>the quick brown fox</ThreadQuote>);
    const quote = screen.getByText("the quick brown fox");
    expect(quote.className).toContain("text-muted-foreground");
    expect(quote.className).toContain("pl-4");
    expect(quote.className).not.toContain("border-l");
  });
});

describe("ThreadByline", () => {
  it("says the author and the time, marks an edited post, and puts `end` after them", () => {
    const { rerender } = render(
      <ThreadByline
        at={<span>5m</span>}
        author={<span>alice</span>}
        end={<button type="button">Edit</button>}
      />
    );
    const line = screen.getByText("alice").closest("p");
    expect(line?.textContent).toBe("alice·5m");
    expect(screen.getByRole("button", { name: "Edit" })).toBeDefined();
    rerender(<ThreadByline at={<span>5m</span>} author={<span>alice</span>} edited />);
    expect(screen.getByText("alice").closest("p")?.textContent).toBe("alice·5medited");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
