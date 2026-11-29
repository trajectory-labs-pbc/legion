import { describe, expect, test } from "bun:test";

import { contextWindow } from "./context-window";

describe("contextWindow", () => {
  test("LV-62 the share of the window, with the tokens and the window as a person reads them", () => {
    expect(contextWindow({ contextWindow: 200_000, tokens: 68_000 })).toEqual({
      share: 34,
      figures: "68,000 of 200,000 tokens",
      near: false,
      advice:
        "When it is nearly full the session drops its oldest turns, so give it less to read, or give the next piece of work to another agent.",
    });
  });

  test("LV-62 from 80 percent the window is nearly full, and says what follows", () => {
    const window = contextWindow({ contextWindow: 200_000, tokens: 160_000 });
    expect(window?.near).toBe(true);
    expect(window?.advice).toStartWith("This window is nearly full.");
    expect(contextWindow({ contextWindow: 200_000, tokens: 158_000 })?.near).toBe(false);
  });

  test("LV-62 no meter for a session that published no figures, or none that make a share", () => {
    expect(contextWindow(undefined)).toBeUndefined();
    expect(contextWindow({ contextWindow: 0, tokens: 10 })).toBeUndefined();
  });
});
