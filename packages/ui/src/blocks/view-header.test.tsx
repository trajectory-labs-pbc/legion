import { describe, expect, it } from "bun:test";
import { render, screen } from "@testing-library/react";

import { HeaderTab, ViewHeader } from "#registry/legion/blocks/view-header";
import { HeaderStartContext } from "#registry/legion/lib/header-start";

describe("ViewHeader", () => {
  it("is one 44 px row with a line under it: the control, the h1, the count, the tabs, then the end", () => {
    const { container } = render(
      // The frame's control comes from the frame, not from the page.
      <HeaderStartContext value={<button type="button">Show sidebar</button>}>
        <ViewHeader
          count={12}
          end={<button type="button">Display</button>}
          tabs={<a href="/answers">Answered by you</a>}
          title="Inbox"
        />
      </HeaderStartContext>
    );
    const header = container.querySelector("header");
    expect(header?.className).toContain("h-11");
    expect(header?.className).toContain("border-b");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Inbox");
    expect(header?.textContent).toBe("Show sidebarInbox12Answered by youDisplay");
    expect(screen.getByRole("button", { name: "Display" }).parentElement?.className).toContain(
      "ml-auto"
    );
  });

  it.each([undefined, false])("draws only its title when its other slots are %p", (empty) => {
    const { container } = render(<ViewHeader end={empty} tabs={empty} title="Inbox" />);
    expect(container.querySelector("header")?.children).toHaveLength(1);
  });

  it("shows a count of zero once the view's read is ready, and none before", () => {
    const { container, rerender } = render(<ViewHeader title="Inbox" />);
    expect(container.querySelector('[data-slot="count"]')).toBeNull();
    rerender(<ViewHeader count={0} title="Inbox" />);
    expect(container.querySelector('[data-slot="count"]')?.textContent).toBe("0");
  });

  it("truncates the title first, scrolls the tabs sideways, and never shrinks the end", () => {
    render(
      <ViewHeader
        end={<button type="button">Display</button>}
        tabs={<a href="/x">Tab</a>}
        title="Inbox"
      />
    );
    const title = screen.getByRole("heading", { level: 1 }).className.split(" ");
    expect(title).toEqual(expect.arrayContaining(["truncate", "min-w-0", "shrink-100"]));
    const tabs = screen.getByRole("link", { name: "Tab" }).parentElement?.className.split(" ");
    expect(tabs).toEqual(expect.arrayContaining(["overflow-x-auto", "scrollbar-none", "min-w-0"]));
    expect(tabs).not.toContain("overflow-hidden");
    // The header's full 44 px, so a target drawn around a 28 px tab is not cut.
    expect(tabs).toEqual(expect.arrayContaining(["-my-2", "py-2"]));
    expect(screen.getByRole("button", { name: "Display" }).parentElement?.className).toContain(
      "shrink-0"
    );
  });

  it("draws a tab as a 28 px link with the shape of a highlight, muted while open", () => {
    render(
      <>
        <HeaderTab aria-current="page" href="/">
          Open
        </HeaderTab>
        <HeaderTab href="/answers">Answered</HeaderTab>
      </>
    );
    const open = screen.getByRole("link", { name: "Open" }).className.split(" ");
    for (const name of [
      "h-control-sm",
      "relative",
      "rounded-md",
      "px-2",
      "aria-[current=page]:bg-row-selected",
    ]) {
      expect(open).toContain(name);
    }
    expect(open).toContain("hover:bg-secondary");
    // No sidebar token on the content panel.
    expect(open.filter((name) => name.includes("sidebar"))).toEqual([]);
    expect(screen.getByRole("link", { name: "Answered" }).getAttribute("aria-current")).toBeNull();
  });
});
