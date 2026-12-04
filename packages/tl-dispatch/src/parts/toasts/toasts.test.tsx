import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";

import { chipsOf } from "@/commands/key-chips";
import { appKeymap } from "@/upstream/keys";
import { appTree } from "../../../tests/app";
import { press } from "../../../tests/keymap";
import { mount } from "../../../tests/mount";
import { settle } from "../../../tests/react";
import { toastLines } from "../../../tests/toasts";
import { ToastHost } from "./toast-host";
import { ACTION_TOAST_MS, raiseToast, TOAST_MS, toastManager } from "./toasts";

const titles = toastLines;
const raise = (...requests: Parameters<typeof raiseToast>[0][]) =>
  act(() => {
    for (const request of requests) raiseToast(request);
  });
const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));

let host: { unmount(): void };

beforeEach(() => {
  jest.useFakeTimers();
  host = mount(appTree(<ToastHost />));
});

afterEach(() => {
  // Runs the closed toasts' timers here, so none fires in the next test.
  act(() => {
    toastManager.close();
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe("toasts", () => {
  test("a toast closes after 5 seconds, and one with an action after 8", async () => {
    raise(
      { title: "Copied CORE-12" },
      { title: "Snoozed", action: { label: "Undo", run: () => {} } }
    );
    await wait(TOAST_MS - 1);
    expect(titles()).toEqual(["Copied CORE-12", "Snoozed"]);
    await wait(1);
    expect(titles()).toEqual(["Snoozed"]);
    await wait(ACTION_TOAST_MS - TOAST_MS);
    expect(titles()).toEqual([]);
  });

  test("a toast with an action stays while the pointer is on it", async () => {
    raise({ title: "Snoozed", action: { label: "Undo", run: () => {} } });
    const toast = document.querySelector('[data-slot="toast"]');
    if (toast === null) throw new Error("no toast");
    // The mouse events React reads, on the fake clock.
    fireEvent.mouseEnter(toast);
    await wait(ACTION_TOAST_MS * 2);
    expect(titles()).toEqual(["Snoozed"]);
    fireEvent.mouseLeave(toast);
    await wait(ACTION_TOAST_MS);
    expect(titles()).toEqual([]);
  });

  test("a fourth toast closes the oldest", async () => {
    raise({ title: "One" }, { title: "Two" }, { title: "Three" }, { title: "Four" });
    await settle(() => {});
    expect(titles()).toEqual(["Two", "Three", "Four"]);
  });

  test("Shift+Z presses the newest action whatever its label, shown on its button", async () => {
    const pressed: string[] = [];
    const action = (label: string) => ({ label, run: () => pressed.push(label) });
    raise(
      { title: "Snoozed", action: action("Undo") },
      { title: "Could not dismiss", failure: true, action: action("Retry") },
      { title: "Copied CORE-12" }
    );
    const retry = screen.getByRole("button", { hidden: true, name: "Retry" });
    expect(retry.textContent).toBe(`Retry${chipsOf("Shift+Z").flat().join("")}`);
    expect(retry.getAttribute("aria-keyshortcuts")).toBe("Shift+Z");
    expect(press(appKeymap, "Z", { shiftKey: true })).toBe(true);
    expect(pressed).toEqual(["Retry"]);
    expect(titles()).toEqual(["Snoozed", "Copied CORE-12"]);
    expect(press(appKeymap, "Z", { shiftKey: true })).toBe(true);
    expect(pressed).toEqual(["Retry", "Undo"]);
    // No toast with an action is left, so the key stays the browser's.
    expect(press(appKeymap, "Z", { shiftKey: true })).toBe(false);
  });

  test("an action does not outlive its host: a new host's Shift+Z presses nothing", async () => {
    const pressed: string[] = [];
    raise({ title: "Snoozed", action: { label: "Undo", run: () => pressed.push("Undo") } });
    act(() => host.unmount());
    host = mount(appTree(<ToastHost />));
    await settle(() => {});
    expect(press(appKeymap, "Z", { shiftKey: true })).toBe(false);
    expect(pressed).toEqual([]);
  });

  test("an action runs once, though its closing toast still shows the button", async () => {
    let runs = 0;
    raise({ title: "Snoozed", action: { label: "Undo", run: () => void runs++ } });
    const undo = screen.getByRole("button", { hidden: true, name: "Undo" });
    act(() => fireEvent.click(undo));
    act(() => fireEvent.click(undo));
    expect(runs).toBe(1);
  });
});
