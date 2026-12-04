import { describe, expect, test } from "bun:test";

import { pageOfRows } from "./bands";

describe("pageOfRows", () => {
  const rows = Array.from({ length: 121 }, (_, at) => at);

  test("draws 50 rows a page, and Show more draws a page, or the rest when fewer wait", () => {
    expect(pageOfRows(rows, 1)).toEqual({ drawn: rows.slice(0, 50), more: 50 });
    expect(pageOfRows(rows, 2).more).toBe(21);
    expect(pageOfRows(rows, 3)).toEqual({ drawn: rows, more: 0 });
  });

  test("draws the page size a page gives", () => {
    expect(pageOfRows(rows, 2, 30)).toEqual({ drawn: rows.slice(0, 60), more: 30 });
  });
});
