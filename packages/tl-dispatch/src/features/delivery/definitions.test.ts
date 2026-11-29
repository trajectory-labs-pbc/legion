import { describe, expect, test } from "bun:test";

import { failureRateBreakdown, finePercentText } from "./definitions";

describe("the change failure rate's words", () => {
  test("DLV-25 a rate has two decimals, so a rate just under its target reads under it", () => {
    expect(finePercentText(0.0496)).toBe("4.96%");
    expect(finePercentText(0.05)).toBe("5.00%");
  });

  test("DLV-25 the breakdown counts the deploys with a confirmed break, then those with only unreviewed flags", () => {
    expect(failureRateBreakdown(1, 3)).toBe(
      "1 deploy with a confirmed break; 2 more with only unreviewed flags"
    );
    expect(failureRateBreakdown(2, 2)).toBe(
      "2 deploys with a confirmed break; none with only unreviewed flags"
    );
  });
});
