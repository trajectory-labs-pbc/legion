import { describe, expect, mock, test } from "bun:test";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";

import type { Read } from "@/data/read";
import { mount } from "../../../tests/mount";
import { onFakeClock, tick } from "../../../tests/upstream";
import { InboxListBoundary, useHeldInboxList } from "./list-states";

const READY: Read<unknown> = { state: "ready", data: [], refreshError: undefined };

/** The boundary for `read`, held as the Inbox view holds it. */
function Held({ read, empty }: { read: Read<unknown>; empty?: ReactNode }): ReactNode {
  const held = useHeldInboxList(read);
  return (
    <InboxListBoundary empty={empty} read={held.read} skeleton={held.skeleton}>
      <p>rows</p>
    </InboxListBoundary>
  );
}

/** The boundary for `read`, with its rows and, when given, its empty list. */
const boundary = (read: Read<unknown>, empty?: ReactNode) => <Held empty={empty} read={read} />;

const draw = (read: Read<unknown>, empty?: ReactNode) => mount(boundary(read, empty));

/**
 * INB-28's timeline on the fake clock: a loading list's skeleton shows at 200 ms, `read` comes at
 * 251 ms, and the skeleton is still there at 499 ms. Gives the view and the clock's start.
 */
async function heldTo499(read: Read<unknown>) {
  const start = Date.now();
  const view = draw({ state: "loading" });
  await tick(250);
  expect(screen.getByRole("status", { name: "Loading your inbox" })).toBeDefined();
  view.rerender(boundary(read));
  await tick(247);
  expect(Date.now() - start).toBe(499);
  expect(screen.getByRole("status", { name: "Loading your inbox" })).toBeDefined();
  return { view, start };
}

describe("the Inbox list's states", () => {
  test("a list that loads draws nothing for 200 ms, then still rows labelled Loading your inbox", async () => {
    await onFakeClock(async () => {
      const view = draw({ state: "loading" });
      await tick(150);
      expect(screen.queryByRole("status")).toBeNull();
      await tick(100);
      const status = screen.getByRole("status", { name: "Loading your inbox" });
      // Six rows, each the row's shape: the avatar, two lines and the time.
      expect(status.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(24);
      expect(screen.queryByText("rows")).toBeNull();
      view.unmount();
    });
  });

  test("INB-28 a skeleton shown at 200 ms whose read answers at 251 ms stays until 500 ms", async () => {
    await onFakeClock(async () => {
      const { view, start } = await heldTo499(READY);
      expect(screen.queryByText("rows")).toBeNull();
      await tick(0);
      expect(Date.now() - start).toBe(500);
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.getByText("rows")).toBeDefined();
      view.unmount();
    });
  });

  test("INB-28 a skeleton shown at 200 ms whose read fails at 251 ms stays until 500 ms, then the failure shows", async () => {
    await onFakeClock(async () => {
      const { view, start } = await heldTo499({
        state: "error",
        error: new Error("down"),
        retrying: false,
        retry: () => {},
      });
      expect(screen.queryByRole("alert")).toBeNull();
      await tick(0);
      expect(Date.now() - start).toBe(500);
      expect(screen.queryByRole("status")).toBeNull();
      expect(screen.getByRole("alert").textContent).toContain("Could not load your inbox.");
      view.unmount();
    });
  });

  test("a failed read says Could not load your inbox., and its Retry reads again", async () => {
    const retry = mock(() => {});
    draw({ state: "error", error: new Error("down"), retrying: false, retry });
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Could not load your inbox.");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("rows")).toBeNull();
  });

  test("a read Dispatch refused offers no Retry", () => {
    draw({ state: "error", error: new Error("no"), retrying: false, refusal: "forbidden" });
    expect(screen.getByRole("alert").textContent).toContain("Could not load your inbox.");
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  test("a ready list draws its empty list when one is given, else its rows", () => {
    const empty = draw(READY, <p>Nothing needs you</p>);
    expect(screen.getByText("Nothing needs you")).toBeDefined();
    expect(screen.queryByText("rows")).toBeNull();
    empty.unmount();
    draw(READY);
    expect(screen.getByText("rows")).toBeDefined();
  });

  test("an empty list of null keeps the rows", () => {
    draw(READY, null);
    expect(screen.getByText("rows")).toBeDefined();
  });
});
