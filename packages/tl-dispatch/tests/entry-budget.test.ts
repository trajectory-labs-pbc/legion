import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { entryBudget, entryChunk, measureEntry } from "../scripts/check-entry-budget";

describe("the entry chunk", () => {
  test("is the first /assets/index-*.js script, as the server reads it", () => {
    const html =
      '<script src="/theme.js"></script><script type="module" src="/assets/index-a1.js"></script>';
    expect(entryChunk(html)).toBe("/assets/index-a1.js");
  });

  test("a build with no entry script is refused", () => {
    expect(() => entryChunk('<script src="/assets/vendor-a1.js"></script>')).toThrow("names no");
  });

  describe("budget", () => {
    let dir = "";
    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "budgets-"));
    });
    afterEach(() => rmSync(dir, { recursive: true }));
    const budgets = (text: string) => {
      const file = join(dir, "route-budgets.json");
      writeFileSync(file, text);
      return file;
    };

    test("is upstream's entry budget plus the fork's share", () => {
      // The fork's share is the figure the person approved: a change to it fails here.
      expect(entryBudget(budgets('{"entry": 1000}'))).toBe(1000 + 140_000);
    });

    test("refuses a budgets file whose entry is missing or not whole bytes, never NaN", () => {
      for (const text of ['{"other": 1}', '{"entry": "1000"}', '{"entry": 1.5}', '{"entry": 0}']) {
        expect(() => entryBudget(budgets(text))).toThrow("names no entry budget");
      }
    });
  });

  describe("measured", () => {
    let dist = "";
    beforeEach(() => {
      dist = mkdtempSync(join(tmpdir(), "entry-"));
      mkdirSync(join(dist, "assets"));
      writeFileSync(join(dist, "assets/index-x.js"), "x".repeat(1000));
    });
    afterEach(() => rmSync(dist, { recursive: true }));

    test("is counted raw and gzipped", () => {
      writeFileSync(
        join(dist, "index.html"),
        '<script type="module" src="/assets/index-x.js"></script>'
      );
      const size = measureEntry(dist);
      expect(size.bytes).toBe(1000);
      expect(size.gzipBytes).toBeLessThan(100);
    });

    test("counts the chunks the page preloads with it, so a split hides no bytes", () => {
      writeFileSync(
        join(dist, "index.html"),
        '<script type="module" src="/assets/index-x.js"></script>' +
          '<link rel="modulepreload" crossorigin href="/assets/vendor-y.js">' +
          '<link rel="stylesheet" href="/assets/index-z.css">'
      );
      writeFileSync(join(dist, "assets/vendor-y.js"), "y".repeat(500));
      writeFileSync(join(dist, "assets/index-z.css"), "z".repeat(300));
      expect(measureEntry(dist).bytes).toBe(1500);
    });
  });
});
