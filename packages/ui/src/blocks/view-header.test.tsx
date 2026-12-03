import { describe, expect, it } from "bun:test";
import { act, render, renderHook, screen } from "@testing-library/react";

import { useHeaderMenu, ViewHeader } from "#registry/legion/blocks/view-header";

describe("ViewHeader", () => {
  it("is one 44 px row with a line under it: the control, the h1, the count, the tabs, the controls, then the end", () => {
    const { container } = render(
      <ViewHeader
        controls={<button type="button">Filter</button>}
        count={12}
        end={<button type="button">Display</button>}
        start={<button type="button">Show sidebar</button>}
        tabs={<a href="/answers">Answered by you</a>}
        title="Inbox"
      />
    );
    const header = container.querySelector("header");
    expect(header?.className).toContain("h-11");
    expect(header?.className).toContain("border-b");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Inbox");
    expect(header?.textContent).toBe("Show sidebarInbox12Answered by youFilterDisplay");
    expect(screen.getByRole("button", { name: "Display" }).parentElement?.className).toContain(
      "ml-auto"
    );
  });

  it.each([undefined, false])("draws only its title when its other slots are %p", (empty) => {
    const { container } = render(
      <ViewHeader controls={empty} count={0} end={empty} tabs={empty} title="Inbox" />
    );
    expect(container.querySelector("header")?.children).toHaveLength(1);
  });

  it("clips the tabs sideways, so they never paint over the end, and leaves the controls unclipped", () => {
    render(
      <ViewHeader
        controls={<button type="button">Filter</button>}
        end={<button type="button">Display</button>}
        tabs={<a href="/x">Tab</a>}
        title="Inbox"
      />
    );
    expect(screen.getByRole("link", { name: "Tab" }).parentElement?.className).toContain(
      "overflow-x-clip"
    );
    expect(screen.getByRole("button", { name: "Filter" }).parentElement?.className).toBe(
      "flex min-w-0 items-center gap-1"
    );
  });
});

describe("useHeaderMenu", () => {
  it("gives the focus back to where a key opened the menu, while that element is on the page", () => {
    // A row of the page's own, which the test takes off the page as a filter would.
    const row = document.body.appendChild(document.createElement("button"));
    row.focus();
    const { result } = renderHook(() => useHeaderMenu(true));
    act(() => result.current.openByKey());
    expect(result.current.open).toBe(true);
    expect(result.current.returnFocusTo()).toBe(row);
    row.remove();
    expect(result.current.returnFocusTo()).toBeNull();
  });

  it("leaves the focus to the menu's button when the button opened it", () => {
    render(<button type="button">Row</button>);
    screen.getByRole("button", { name: "Row" }).focus();
    const { result } = renderHook(() => useHeaderMenu(true));
    act(() => result.current.openByKey());
    act(() => result.current.onOpenChange(false));
    act(() => result.current.onOpenChange(true));
    expect(result.current.returnFocusTo()).toBeNull();
  });

  it("closes while the header is not drawn, and stays closed when it comes back", () => {
    const { result, rerender } = renderHook(({ shown }) => useHeaderMenu(shown), {
      initialProps: { shown: true },
    });
    act(() => result.current.onOpenChange(true));
    rerender({ shown: false });
    expect(result.current.open).toBe(false);
    rerender({ shown: true });
    expect(result.current.open).toBe(false);
  });
});
