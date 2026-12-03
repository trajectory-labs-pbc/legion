import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packageFiles, RULES, type Rule, type SourceFile, tierViolations } from "./tiers";

const file = (path: string, text = ""): SourceFile => ({ path, text });
const imports = (path: string, ...specifiers: string[]) =>
  file(path, specifiers.map((specifier) => `import "${specifier}";\n`).join(""));

const NAV_INDEX = file("components/nav/index.ts", 'export * from "./nav";');
const NAV = [NAV_INDEX, file("components/nav/nav.tsx")];
const LIST_VIEW_INDEX = file("blocks/list-view/index.ts", 'export * from "./list-view";');
const BUTTON = file("ui/button.tsx");

/** Each rule, and a set of files in which it is the only rule that fails. */
const REFUSED: readonly [Rule, readonly SourceFile[]][] = [
  ["top-folders", [file("hooks/use-thing.ts")]],
  ["ui-files", [file("ui/chip.tsx")]],
  ["imports-resolve", [imports("ui/button.tsx", "#registry/legion/ui/nope")]],
  [
    "own-tier-or-lower",
    [
      imports("ui/button.tsx", "#registry/legion/blocks/list-view"),
      LIST_VIEW_INDEX,
      file("blocks/list-view/list-view.tsx"),
    ],
  ],
  ["helpers-import-no-tier", [imports("lib/utils.ts", "#registry/legion/ui/button"), BUTTON]],
  ["only-tests-import-test", [imports("ui/button.tsx", "../test/setup"), file("test/setup.ts")]],
  ["nothing-outside-the-package", [imports("ui/button.tsx", "@tanstack/react-query")]],
  ["nothing-outside-the-package", [imports("ui/button.tsx", "../../../tl-dispatch/src/main")]],
  ["nothing-outside-the-package", [imports("ui/button.tsx", "../../scripts/registry")]],
  [
    "through-the-index",
    [
      imports("blocks/list-view/list-view.tsx", "../../components/nav/nav"),
      LIST_VIEW_INDEX,
      ...NAV,
    ],
  ],
  ["no-own-index", [imports("blocks/list-view/list-view.tsx", "./index"), LIST_VIEW_INDEX]],
  [
    "no-own-index",
    [
      imports("blocks/list-view/list-view.tsx", "#registry/legion/blocks/list-view"),
      LIST_VIEW_INDEX,
    ],
  ],
  ["index-only-at-the-root", [file("components/value/index.ts")]],
  ["index-only-at-the-root", [...NAV, file("components/nav/parts/index.ts")]],
  [
    "no-cycles",
    [
      imports("blocks/a/a.tsx", "#registry/legion/blocks/b"),
      file("blocks/a/index.ts", 'export * from "./a";'),
      imports("blocks/b/b.tsx", "#registry/legion/blocks/a"),
      file("blocks/b/index.ts", 'export * from "./b";'),
    ],
  ],
];

/** Imports the rules allow, each beside a rule it could be mistaken for. */
const ALLOWED: readonly [string, readonly SourceFile[]][] = [
  [
    "a block imports a component through its index, a value and the shadcn tier",
    [
      imports(
        "blocks/list-view/list-view.tsx",
        "#registry/legion/components/nav",
        "#registry/legion/components/value/count",
        "#registry/legion/ui/button",
        "#registry/legion/lib/utils"
      ),
      LIST_VIEW_INDEX,
      ...NAV,
      file("components/value/count.tsx"),
      BUTTON,
      file("lib/utils.ts"),
    ],
  ],
  [
    "a folder's file imports its sibling",
    [imports("components/nav/nav.tsx", "./nav-row"), NAV_INDEX, file("components/nav/nav-row.tsx")],
  ],
  [
    "a test imports test helpers and the package's scripts",
    [
      imports("ui/button.test.tsx", "../test/setup", "../../scripts/registry"),
      file("test/setup.ts"),
    ],
  ],
  ["a helper's test draws a part", [imports("styles/styles.test.ts", "../ui/button"), BUTTON]],
];

describe("the UI package's tiers", () => {
  test("hold for every file of the package", () => {
    expect(tierViolations(packageFiles())).toEqual([]);
  });

  for (const [rule, files] of REFUSED) {
    test(`${rule} refuses ${files[0]?.path}: ${files[0]?.text.trim() || "(the file itself)"}`, () => {
      expect(tierViolations(files).map((violation) => violation.rule)).toEqual([rule]);
    });
  }

  for (const [name, files] of ALLOWED) {
    test(`allow ${name}`, () => {
      expect(tierViolations(files)).toEqual([]);
    });
  }

  test("each rule has a test that it refuses, and a heading in tiers.md", () => {
    const guide = readFileSync(join(import.meta.dir, "tiers.md"), "utf8");
    const headings = [...guide.matchAll(/^## .*\(`([a-z-]+)`\)$/gm)].map((match) => match[1]);
    expect(headings).toEqual([...RULES]);
    expect([...new Set(REFUSED.map(([rule]) => rule))]).toEqual([...RULES]);
  });
});
