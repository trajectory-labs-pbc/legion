import { describe, expect, test } from "bun:test";

import { keptPicks, maskedPicks, writtenPicks } from "./draft-picks";

const PLANNER = { shown: "@Planner", written: "[@Planner](dispatch://agent/planner-session)" };
const ALICE = { shown: "@alice", written: "[@alice](dispatch://user/alice)" };

describe("draft picks", () => {
  test("LV-50 a send writes each picked name as its mention, and leaves the rest as typed", () => {
    expect(writtenPicks("ask @Planner and @alice, then @Planner", [PLANNER, ALICE])).toBe(
      "ask [@Planner](dispatch://agent/planner-session) and [@alice](dispatch://user/alice), then @Planner"
    );
    expect(writtenPicks("ask @Planner twice: @Planner", [PLANNER, PLANNER])).toBe(
      "ask [@Planner](dispatch://agent/planner-session) twice: [@Planner](dispatch://agent/planner-session)"
    );
  });

  test("LV-50 a pick whose name the person edited away is dropped, and its words go as typed", () => {
    expect(keptPicks("ask @Plan", [PLANNER, ALICE])).toEqual([]);
    expect(keptPicks("ask @alice", [PLANNER, ALICE])).toEqual([ALICE]);
    expect(writtenPicks("ask @Plan", keptPicks("ask @Plan", [PLANNER]))).toBe("ask @Plan");
  });

  test("LV-50 the picker reads the draft with each picked name blanked out, at its length", () => {
    expect(maskedPicks("ask @Planner @pl", [PLANNER])).toBe("ask ________ @pl");
  });
});
