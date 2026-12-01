import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import {
  ThreadActions,
  ThreadByline,
  ThreadItem,
  ThreadNotice,
  ThreadPost,
  ThreadQuote,
} from "#registry/legion/blocks/thread";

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
  it("says the author and the time on one line, and marks an edited post", () => {
    const { rerender } = render(<ThreadByline at={<span>5m</span>} author={<span>alice</span>} />);
    const line = screen.getByText("alice").closest("p");
    expect(line?.textContent).toBe("alice·5m");
    rerender(<ThreadByline at={<span>5m</span>} author={<span>alice</span>} edited />);
    expect(screen.getByText("alice").closest("p")?.textContent).toBe("alice·5medited");
  });
});

describe("ThreadNotice", () => {
  it("reads its words out as a status and puts its actions after them", () => {
    const { rerender } = render(
      <ThreadNotice actions={<button type="button">Reply</button>}>
        Your reply is kept.
      </ThreadNotice>
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Your reply is kept.");
    expect(status.className).toContain("text-muted-foreground");
    const reply = screen.getByRole("button", { name: "Reply" });
    expect(status.compareDocumentPosition(reply) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status.contains(reply)).toBe(false);
    rerender(<ThreadNotice>Your reply is kept.</ThreadNotice>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("ThreadActions", () => {
  it("is a named toolbar, hidden at rest, shown while its thread or post is hovered or focused, and always on touch", () => {
    render(
      <ThreadItem aria-label="Thread">
        <ThreadActions label="Thread actions" of="thread">
          <button type="button">Resolve</button>
        </ThreadActions>
        <ThreadPost>
          <ThreadActions label="Reply actions" of="post">
            <button type="button">More</button>
          </ThreadActions>
        </ThreadPost>
      </ThreadItem>
    );
    const thread = screen.getByRole("toolbar", { name: "Thread actions" }).className.split(" ");
    const post = screen.getByRole("toolbar", { name: "Reply actions" }).className.split(" ");
    for (const classes of [thread, post]) {
      expect(classes).toContain("opacity-0");
      expect(classes).toContain("pointer-coarse:opacity-100");
    }
    expect(thread).toContain("group-hover/thread:opacity-100");
    expect(thread).toContain("group-focus-within/thread:opacity-100");
    expect(post).toContain("group-hover/post:opacity-100");
    expect(post).toContain("group-focus-within/post:opacity-100");
    expect(screen.getByRole("article", { name: "Thread" }).className).toContain("group/thread");
  });
});
