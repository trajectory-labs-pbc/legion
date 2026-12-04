import { describe, expect, test } from "bun:test";

import { nextPageSize, pageOfRows } from "./bands";

describe("pageOfRows", () => {
  const rows = Array.from({ length: 121 }, (_, at) => at);

  test("draws 50 rows a page, and holds the rest behind Show more", () => {
    expect(pageOfRows(rows, 1)).toEqual({ drawn: rows.slice(0, 50), held: 71 });
    expect(pageOfRows(rows, 2).held).toBe(21);
    expect(pageOfRows(rows, 3)).toEqual({ drawn: rows, held: 0 });
  });

  test("Show more draws a page, or the rest when fewer wait", () => {
    expect(nextPageSize(71)).toBe(50);
    expect(nextPageSize(21)).toBe(21);
  });
});
