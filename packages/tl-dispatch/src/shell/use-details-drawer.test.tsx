import { afterEach, describe, expect, test } from "bun:test";
import type { ReactNode } from "react";
import type { MarginDrawer } from "@/upstream/shell";

import { MemoryNavigationProvider } from "../../tests/navigation";
import { render as renderAt, settle } from "../../tests/react";
import { useDetailsDrawer } from "./use-details-drawer";

// The drawer is held for the reader's place in the history, which a router gives.
const render = (element: ReactNode) =>
  renderAt(element, {
    wrapper: ({ children }) => (
      <MemoryNavigationProvider path="/issues/AB-1">{children}</MemoryNavigationProvider>
    ),
  });

let drawer: MarginDrawer | undefined;
function Probe({ frame, issue }: { frame: boolean; issue: string | undefined }) {
  drawer = useDetailsDrawer(frame, issue);
  return null;
}

const mounted: { unmount(): void }[] = [];
afterEach(() => {
  for (const view of mounted.splice(0)) view.unmount();
});

describe("useDetailsDrawer", () => {
  test("SHL-29 opens for the issue on screen, and another issue closes it", () => {
    const view = render(<Probe frame issue="AB-1" />);
    mounted.push(view);
    expect(drawer?.open).toBe(false);
    settle(() => drawer?.setOpen(true, "reader"));
    expect(drawer?.open).toBe(true);
    view.rerender(<Probe frame issue="AB-2" />);
    expect(drawer?.open).toBe(false);
    view.rerender(<Probe frame issue="AB-1" />);
    expect(drawer?.open).toBe(false);
  });

  test("SHL-29 control: outside the issue frame there is no drawer", () => {
    mounted.push(render(<Probe frame={false} issue="AB-1" />));
    expect(drawer).toBeUndefined();
  });
});
