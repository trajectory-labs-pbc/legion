// lib/utils.ts's `cn`, tested here and not beside it: Tailwind scans lib/, so these rows' classes
// would reach the generated CSS that styles.test.ts holds to the design rules.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { cn } from "#registry/legion/lib/utils";

const src = join(import.meta.dirname, "..");

// The theme's token classes, read from its aliases, each with a number of the class's group.
const GROUPS = {
  "z-index": ["z", "20"],
  "transition-duration": ["duration", "300"],
  opacity: ["opacity", "40"],
};
const TOKENS = [
  ...readFileSync(join(src, "styles/theme.css"), "utf8").matchAll(
    /--(z-index|transition-duration|opacity)-([a-z][\w-]*):\s*var\(/g
  ),
].map(([, namespace, name]) => {
  const [prefix, number] = GROUPS[namespace as keyof typeof GROUPS];
  return [`${prefix}-${name}`, `${prefix}-${number}`] as const;
});

describe("cn", () => {
  it("reads the theme's token classes", () => {
    expect(TOKENS.map(([token]) => token)).toContain("z-overlay");
    expect(TOKENS.length).toBeGreaterThanOrEqual(5);
  });

  // A caller's class replaces a part's token class of the same group, as it replaced a number.
  it.each(TOKENS)("merges %s with a number of its group, either way", (token, number) => {
    expect(cn(token, number)).toBe(number);
    expect(cn(number, token)).toBe(token);
    expect(cn(`disabled:${token}`, `disabled:${number}`)).toBe(`disabled:${number}`);
  });

  it("merges two token classes of one group", () => {
    expect(cn("z-overlay", "z-raised")).toBe("z-raised");
    expect(cn("duration-modal", "duration-popup")).toBe("duration-popup");
  });

  it("is the one every part and block merges with", () => {
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter(
      (path) => /\.tsx?$/.test(path) && !path.endsWith(".test.ts") && !path.endsWith(".test.tsx")
    );
    const direct = files.filter(
      (path) =>
        path !== join("lib", "utils.ts") &&
        /from "cn(\/[\w-]+)?"/.test(readFileSync(join(src, path), "utf8"))
    );
    expect(files.length).toBeGreaterThan(40);
    expect(direct).toEqual([]);
  });
});
