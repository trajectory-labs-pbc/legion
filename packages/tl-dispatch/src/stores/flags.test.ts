import { describe, expect, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";

import { useFlag, useFlags } from "./flags";

const KEY = "tl-dispatch.flags";
const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "null");

describe("the flags", () => {
  test("a flag is off until this browser turns it on, and the choice is kept with its version", () => {
    const { result } = renderHook(() => useFlag("new-inbox"));
    expect(result.current).toBe(false);
    act(() => useFlags.getState().turn("new-inbox", true));
    expect(result.current).toBe(true);
    expect(stored()).toEqual({ state: { set: { "new-inbox": true } }, version: 1 });
    act(() => useFlags.getState().turn("new-inbox", false));
    expect(result.current).toBe(false);
    expect(stored()).toEqual({ state: { set: { "new-inbox": false } }, version: 1 });
  });

  test("the New Issues flag is off until this browser turns it on, apart from the Inbox's", () => {
    const { result } = renderHook(() => useFlag("new-issues"));
    expect(result.current).toBe(false);
    act(() => useFlags.getState().turn("new-issues", true));
    expect(result.current).toBe(true);
    expect(useFlags.getState().set["new-inbox"]).toBeUndefined();
  });

  test("a choice another tab makes shows in this one", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ state: { set: { "new-inbox": true } }, version: 1 })
    );
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(useFlags.getState().set["new-inbox"]).toBe(true);
  });

  test("a deleted flag's value and a damaged one are dropped as the store loads", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ state: { set: { gone: true, "new-inbox": "on" } }, version: 1 })
    );
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(useFlags.getState().set).toEqual({});
    window.localStorage.setItem(KEY, JSON.stringify({ state: { set: null }, version: 1 }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(useFlags.getState().set).toEqual({});
  });
});
