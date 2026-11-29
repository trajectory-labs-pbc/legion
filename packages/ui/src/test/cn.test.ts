// lib/utils.ts's `cn`, tested here and not beside it: Tailwind scans lib/, so these rows' classes
// would reach the generated CSS that styles.test.ts holds to the design rules.
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { compileToTables, mergeConfigs } from "cn/compiler";
import { defaultConfig } from "cn/config";
import { createCn } from "cn/engine";
import postcss from "postcss";

import { cn } from "#registry/legion/lib/utils";

import { CN_TABLES, cnExtension, cnTablesSource } from "../../scripts/cn-tables";

const src = join(import.meta.dirname, "..");

// Each alias namespace the theme names classes in, with the class prefix and one of Tailwind's
// own sizes in that class's group.
const GROUPS = new Map([
  ["z-index", ["z", "20"]],
  ["transition-duration", ["duration", "300"]],
  ["opacity", ["opacity", "40"]],
  ["radius", ["rounded", "2xl"]],
  ["shadow", ["shadow", "lg"]],
  ["spacing", ["h", "10"]],
] as const);
// The aliases cn reads right without the theme: a colour, a font family, a default, an animation
// (cn takes any `animate-*` value) and a breakpoint (a variant, in no class group).
const READ_WITHOUT_THE_THEME = [
  /^--color-/,
  /^--font-(?!weight-)/,
  /^--default-/,
  /^--animate-/,
  /^--breakpoint-/,
];
// The theme's token classes: every alias in its `@theme` blocks, as a layer, a fade, the disabled
// look, a corner, a shadow or a row height. Each holds its class, a size of its group and its
// namespace.
const aliases: string[] = [];
postcss.parse(readFileSync(join(src, "styles/theme.css"), "utf8")).walkAtRules("theme", (block) => {
  // A reset (`--shadow-*: initial`) clears a namespace and names no class.
  block.walkDecls(/^--/, (decl) => {
    if (!decl.prop.endsWith("*")) aliases.push(decl.prop);
  });
});
const TOKENS = [...GROUPS].flatMap(([namespace, [prefix, size]]) =>
  aliases
    .filter((alias) => alias.startsWith(`--${namespace}-`))
    .map((alias) => alias.slice(`--${namespace}-`.length))
    .map((name) => [`${prefix}-${name}`, `${prefix}-${size}`, namespace] as const)
);

describe("cn", () => {
  it("reads the theme's token classes", () => {
    expect(TOKENS.map(([token]) => token)).toEqual(
      expect.arrayContaining(["z-overlay", "rounded-badge", "rounded-lg", "shadow-popover"])
    );
  });

  // cn reads a class of a namespace it does not know as something else: `text-caption` as a colour.
  it("knows the namespace of every alias of the theme", () => {
    // `--spacing` or `--radius` alone sets the scale its namespace's classes step through.
    const grouped = (alias: string) =>
      [...GROUPS.keys()].some((name) => alias === `--${name}` || alias.startsWith(`--${name}-`));
    const unknown = aliases.filter(
      (alias) => !grouped(alias) && !READ_WITHOUT_THE_THEME.some((pattern) => pattern.test(alias))
    );
    expect(
      unknown.map(
        (alias) => `${alias}: add its namespace to GROUPS here and to NAMESPACES in cn-tables.ts`
      )
    ).toEqual([]);
  });

  // A caller's class replaces a part's token class of the same group, as it replaced a size.
  it.each(TOKENS)("merges %s with a size of its group, either way", (token, size) => {
    expect(cn(token, size)).toBe(size);
    expect(cn(size, token)).toBe(token);
    expect(cn(`disabled:${token}`, `disabled:${size}`)).toBe(`disabled:${size}`);
  });

  // A shadow token is a shadow's size, never its colour, so a shadow colour keeps it.
  it.each(
    TOKENS.filter(([, , namespace]) => namespace === "shadow")
  )("keeps %s beside a shadow colour", (token) => {
    expect(cn(token, "shadow-red-500")).toBe(`${token} shadow-red-500`);
  });

  // An alias named like one of Tailwind's sizes is still a token: cn knows `shadow-sm` and `h-10`,
  // but not `shadow-1` or `h-sm`.
  it("compiles an alias named like a size", () => {
    const extension = cnExtension(
      "@theme { --shadow-1: 0 0 1px; --radius-2: 2px; --spacing-sm: 4px; --z-index-sm: 5; }"
    );
    expect(extension.extend.theme).toEqual({ radius: ["2"], shadow: ["1"], spacing: ["sm"] });
    expect(extension.extend.classGroups).toEqual({ z: [{ z: ["sm"] }] });
    const compiled = compileToTables(mergeConfigs(defaultConfig(), extension));
    const merge = createCn(compiled.tables, compiled.validatorImpls);
    expect(merge("shadow-1", "shadow-red-500")).toBe("shadow-1 shadow-red-500");
    expect(merge("rounded-2", "rounded-lg")).toBe("rounded-lg");
    expect(merge("h-sm", "h-10")).toBe("h-10");
    expect(merge("z-sm", "z-20")).toBe("z-20");
  });

  it("merges two token classes of one group", () => {
    expect(cn("z-overlay", "z-raised")).toBe("z-raised");
    expect(cn("duration-modal", "duration-popup")).toBe("duration-popup");
    expect(cn("shadow-dialog", "shadow-popover")).toBe("shadow-popover");
    expect(cn("h-row", "h-control-sm")).toBe("h-control-sm");
  });

  it("merges with the tables `bun run cn-tables` compiles from the theme as it stands", () => {
    expect(readFileSync(CN_TABLES, "utf8")).toBe(cnTablesSource());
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
