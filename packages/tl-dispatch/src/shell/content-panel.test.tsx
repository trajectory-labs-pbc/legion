import { afterEach, expect, test } from "bun:test";
import { useHeaderStart } from "@legion/ui/lib/header-start";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { GlobalCommands } from "../../tests/global-shell";
import { MemoryNavigationProvider } from "../../tests/navigation";
import { holdShellReads } from "../../tests/network";
import { render, settle } from "../../tests/react";
import { ContentPanel } from "./content-panel";

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** happy-dom's IntersectionObserver never reports: this one reports what a test tells it. */
class FakeObserver {
  static report: ((entry: Partial<IntersectionObserverEntry>) => void) | undefined;
  constructor(callback: IntersectionObserverCallback) {
    FakeObserver.report = (entry) =>
      callback([entry as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {
    FakeObserver.report = undefined;
  }
}

/** A page's header bar: it draws the frame's control at its start, as the UI package's headers do. */
function HeaderBar(): ReactNode {
  return <div data-testid="page-header">{useHeaderStart()}</div>;
}

/** Draws the panel with the sidebar folded or not, under an observer the test reports through;
 *  `flush` draws a rebuilt page, which has its own header bar. */
function drawPanel(flush = false) {
  const real = globalThis.IntersectionObserver;
  globalThis.IntersectionObserver = FakeObserver as unknown as typeof IntersectionObserver;
  cleanups.push(() => {
    globalThis.IntersectionObserver = real;
  });
  holdShellReads();
  const client = new QueryClient();
  const panel = (sidebarFolded: boolean) => (
    <QueryClientProvider client={client}>
      <MemoryNavigationProvider path="/agents">
        <GlobalCommands />
        <ContentPanel
          fillsViewport={false}
          flush={flush}
          issueFrame={false}
          marginRail={false}
          sidebarFolded={sidebarFolded}
        >
          <HeaderBar />
        </ContentPanel>
      </MemoryNavigationProvider>
    </QueryClientProvider>
  );
  const view = render(panel(true));
  cleanups.push(() => view.unmount());
  const row = () => view.container.querySelector('[data-testid="panel-header"]');
  const at = (top: number, isIntersecting: boolean) =>
    settle(() =>
      FakeObserver.report?.({ boundingClientRect: new DOMRect(0, top, 0, 0), isIntersecting })
    );
  const shows = (part: string) =>
    [
      ...view.container.querySelectorAll(
        `[data-testid="${part}"] button[aria-label="Show sidebar"]`
      ),
    ].length;
  const panelClasses = () =>
    view.container.querySelector('[data-testid="content-panel"]')?.className.split(" ") ?? [];
  const showSidebarClasses = (part: string) =>
    view.container
      .querySelector(`[data-testid="${part}"] button[aria-label="Show sidebar"]`)
      ?.className.split(" ") ?? [];
  return {
    at,
    row,
    shows,
    panelClasses,
    showSidebarClasses,
    fold: (folded: boolean) => view.rerender(panel(folded)),
  };
}

test("the folded sidebar's row is stuck only while the page has scrolled under it", () => {
  const { at, row: rowOf } = drawPanel();
  const row = rowOf();
  if (!row) throw new Error("no row");

  // At rest the row's place is in view.
  at(9, true);
  expect(row.hasAttribute("data-stuck")).toBe(false);
  // Scrolled, the page takes the row's place up with it, out over the row's line.
  at(-200, false);
  expect(row.getAttribute("data-stuck")).toBe("true");
  // A place below the window is not one the page has scrolled past.
  at(2000, false);
  expect(row.hasAttribute("data-stuck")).toBe(false);
});

test("folded again, the row starts at rest, not stuck as it was when the sidebar came back", () => {
  const { at, row, fold } = drawPanel();
  at(-200, false);
  expect(row()?.getAttribute("data-stuck")).toBe("true");
  fold(false);
  expect(row()).toBeNull();
  // The new observer has not reported yet: the row is drawn as the page at rest has it.
  fold(true);
  expect(row()?.hasAttribute("data-stuck")).toBe(false);
});

test("folded, a page upstream draws gets the row with Show sidebar, and its own header none", () => {
  const { row, shows, panelClasses, showSidebarClasses } = drawPanel(false);
  expect(row()).not.toBeNull();
  expect(shows("panel-header")).toBe(1);
  expect(shows("page-header")).toBe(0);
  expect(panelClasses()).toContain("[--panel-row:--spacing(11)]");
  // The row is not on the gutter: it keeps the button where its own padding puts it.
  expect(showSidebarClasses("panel-header")).not.toContain("-ml-1.5");
});

test("folded, a rebuilt page draws one bar: its header starts with Show sidebar, and no row", () => {
  const { row, shows, panelClasses, showSidebarClasses, fold } = drawPanel(true);
  expect(row()).toBeNull();
  expect(shows("page-header")).toBe(1);
  expect(panelClasses()).not.toContain("[--panel-row:--spacing(11)]");
  // The bar's first padded control is pulled by its padding, so its icon is on the gutter (GP2).
  expect(showSidebarClasses("page-header")).toContain("-ml-1.5");
  // The page's own top corners stay the panel's.
  const inner = document.querySelector('[data-testid="page-header"]')?.parentElement;
  expect(inner?.className.split(" ")).toContain("md:rounded-t-lg");
  // Unfolded, the sidebar has Hide sidebar, and the header draws nothing at its start.
  fold(false);
  expect(shows("page-header")).toBe(0);
});
