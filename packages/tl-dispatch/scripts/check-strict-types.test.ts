import { describe, expect, test } from "bun:test";
import { ownErrors } from "./check-strict-types";

describe("strict types", () => {
  test("counts an error in this package's files and not in upstream's", () => {
    const output = [
      "src/a.ts(1,2): error TS2532: Object is possibly 'undefined'.",
      "e2e/b.e2e.ts(3,4): error TS18048: 'x' is possibly 'undefined'.",
      "../dispatch/web/src/c.ts(5,6): error TS2532: Object is possibly 'undefined'.",
      "  continued message line",
    ].join("\n");
    expect(ownErrors(output)).toEqual([
      "src/a.ts(1,2): error TS2532: Object is possibly 'undefined'.",
      "e2e/b.e2e.ts(3,4): error TS18048: 'x' is possibly 'undefined'.",
    ]);
  });
});
