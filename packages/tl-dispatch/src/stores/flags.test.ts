import { describe, expect, test } from "bun:test";
import { act, renderHook } from "@testing-library/react";

import { FLAGS, useFlag, useFlags } from "./flags";

const KEY = "tl-dispatch.flags";
const stored = () => JSON.parse(window.localStorage.getItem(KEY) ?? "null");

describe("the flags", () => {
  test("a flag is at its default until this browser sets it, and the choice is kept with its version", () => {
    const { result } = renderHook(() => useFlag("new-inbox"));
    expect(result.current).toBe(FLAGS["new-inbox"].default);
    act(() => useFlags.getState().turn("new-inbox", true));
    expect(result.current).toBe(true);
    expect(stored()).toEqual({ state: { set: { "new-inbox": true } }, version: 1 });
    act(() => useFlags.getState().turn("new-inbox", false));
    expect(result.current).toBe(false);
    expect(stored()).toEqual({ state: { set: { "new-inbox": false } }, version: 1 });
  });

  test("a choice another tab makes shows in this one", () => {
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ state: { set: { "new-inbox": true } }, version: 1 })
    );
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    expect(useFlags.getState().set["new-inbox"]).toBe(true);
  });
});
