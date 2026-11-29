// lib/utils.ts's `cn`, tested here and not beside it: Tailwind scans lib/, so these rows' classes
// would reach the generated CSS that styles.test.ts holds to the design rules.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { cn } from "#registry/legion/lib/utils";

const src = join(import.meta.dirname, "..");

describe("cn", () => {
  // A caller's class replaces a part's token class of the same group, as it replaced a number.
  it.each([
    ["z-overlay", "z-[60]", "z-[60]"],
    ["z-raised", "z-20", "z-20"],
    ["z-[60]", "z-overlay", "z-overlay"],
    ["z-overlay", "z-raised", "z-raised"],
    ["duration-popup", "duration-300", "duration-300"],
    ["duration-modal", "duration-popup", "duration-popup"],
    ["opacity-disabled", "opacity-40", "opacity-40"],
    ["disabled:opacity-disabled", "disabled:opacity-40", "disabled:opacity-40"],
  ])("merges %s with a later %s", (part, caller, merged) => {
    expect(cn(part, caller)).toBe(merged);
  });

  it("is the one every part and block merges with", () => {
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
      (path) => /\.tsx?$/.test(path) && !path.endsWith(".test.ts") && !path.endsWith(".test.tsx")
    );
    const direct = files.filter(
      (path) =>
        path !== join("lib", "utils.ts") && /from "cn"/.test(readFileSync(join(src, path), "utf8"))
    );
    expect(files.length).toBeGreaterThan(40);
    expect(direct).toEqual([]);
  });
});
