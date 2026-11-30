import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/** The package's tiers, from the bottom. A file imports only its own tier or a lower one, so a
 *  primitive never depends on a composite: a block composes components, and a component that
 *  needs a block's layout takes it as a slot. */
const TIERS = ["lib", "components", "blocks"] as const;
type Tier = (typeof TIERS)[number];

const SRC = import.meta.dir;
const ALIAS: Record<string, Tier> = { lib: "lib", ui: "components", blocks: "blocks" };

function tierOfPath(path: string): Tier | undefined {
  const top = relative(SRC, path).split("/")[0];
  return TIERS.find((tier) => tier === top);
}

/** The tier an import names: the registry alias, or a relative path inside `src`. */
export function tierOfImport(from: string, specifier: string): Tier | undefined {
  const alias = /^#registry\/legion\/([^/]+)\//.exec(specifier)?.[1];
  if (alias !== undefined) return ALIAS[alias];
  if (specifier.startsWith(".")) return tierOfPath(resolve(dirname(from), specifier));
  return undefined;
}

export function tierBreaks(path: string, source: string): string[] {
  const own = tierOfPath(path);
  if (own === undefined) return [];
  return [...source.matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].flatMap(([, specifier]) => {
    const target = specifier === undefined ? undefined : tierOfImport(path, specifier);
    return target !== undefined && TIERS.indexOf(target) > TIERS.indexOf(own)
      ? [`${relative(SRC, path)} (${own}) imports ${specifier} (${target})`]
      : [];
  });
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("tiers", () => {
  test("no file imports a higher tier", () => {
    const breaks = TIERS.flatMap((tier) => sourceFiles(join(SRC, tier))).flatMap((path) =>
      tierBreaks(path, readFileSync(path, "utf8"))
    );
    expect(breaks).toEqual([]);
  });

  test("a component that imports a block, by alias or by path, is a break", () => {
    const component = join(SRC, "components/badge.tsx");
    expect(tierBreaks(component, 'import { Pane } from "#registry/legion/blocks/pane";')).toEqual([
      "components/badge.tsx (components) imports #registry/legion/blocks/pane (blocks)",
    ]);
    expect(tierBreaks(component, 'import { Pane } from "../blocks/pane";')).toHaveLength(1);
    expect(
      tierBreaks(join(SRC, "lib/utils.ts"), 'import { Button } from "#registry/legion/ui/button";')
    ).toHaveLength(1);
  });

  test("an import of its own tier or a lower one, or of a library, is no break", () => {
    const block = join(SRC, "blocks/pane.tsx");
    const source = [
      'import { Button } from "#registry/legion/ui/button";',
      'import { cn } from "cn";',
      'import { ListRow } from "./list-row";',
      'import type { ReactNode } from "react";',
    ].join("\n");
    expect(tierBreaks(block, source)).toEqual([]);
  });
});
