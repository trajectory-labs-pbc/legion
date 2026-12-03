import { describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { temporaryDirectories } from "@legion/test-fixtures/temporary-directories";
import { spawnSync } from "bun";
import {
  packageFiles,
  RULES,
  type Rule,
  type SourceFile,
  tierViolations,
  UI_FILES,
} from "../scripts/tiers";

const file = (path: string, text = ""): SourceFile => ({ path, text });
const imports = (path: string, ...specifiers: string[]) =>
  file(path, specifiers.map((specifier) => `import "${specifier}";\n`).join(""));
const folder = (unit: string, ...files: SourceFile[]) => {
  const name = unit.split("/").at(-1);
  return [file(`${unit}/index.ts`, `export * from "./${name}";`), ...files];
};

const NAV = folder("components/nav", file("components/nav/nav.tsx"));
const listView = (...specifiers: string[]) =>
  folder("blocks/list-view", imports("blocks/list-view/list-view.tsx", ...specifiers));
const BUTTON = file("ui/button.tsx");

/** Each rule, a name for the case, and files in which that rule is the only one that fails. */
const REFUSED: readonly [Rule, string, readonly SourceFile[]][] = [
  ["placement", "a top folder no tier holds", [file("hooks/use-thing.ts")]],
  ["placement", "a loose file in components/", [file("components/thing.tsx")]],
  ["placement", "a folder in a flat folder", [file("components/value/count/count.tsx")]],
  ["placement", "a flat file with another extension", [file("components/value/count.ts")]],
  ["placement", "a file that is no script in components/", [file("components/notes.md")]],
  ["placement", "a stylesheet in a folder", [...NAV, file("components/nav/nav.css")]],
  [
    "placement",
    "a link named like a part",
    [
      file("components/value/count.tsx"),
      { path: "components/value/alias.tsx", text: "", link: true },
    ],
  ],
  ["ui-files", "a file of ui/ that UI_FILES does not name", [file("ui/chip.tsx")]],
  [
    "imports-resolve",
    "a registry name with no file",
    [imports("ui/button.tsx", "#registry/legion/ui/nope")],
  ],
  [
    "imports-resolve",
    "a registry name into a folder",
    [imports("ui/button.tsx", "#registry/legion/components/nav/nav"), ...NAV],
  ],
  [
    "own-tier-or-lower",
    "ui/ importing a block",
    [imports("ui/button.tsx", "#registry/legion/blocks/list-view"), ...listView()],
  ],
  [
    "helpers-import-no-tier",
    "lib/ importing ui/",
    [imports("lib/utils.ts", "#registry/legion/ui/button"), BUTTON],
  ],
  [
    "only-tests-import-test",
    "a source importing a test helper",
    [imports("ui/button.tsx", "../test/setup"), file("test/setup.ts")],
  ],
  [
    "only-tests-import-test",
    "a source importing its folder's test",
    folder(
      "components/nav",
      imports("components/nav/nav.tsx", "./nav.test"),
      file("components/nav/nav.test.tsx")
    ),
  ],
  [
    "only-tests-import-test",
    "a registry name of a test",
    [
      ...folder(
        "components/nav",
        imports("components/nav/nav.tsx", "#registry/legion/ui/button.test")
      ),
      file("ui/button.test.tsx"),
    ],
  ],
  [
    "nothing-outside-the-package",
    "a library that is not a peer dependency",
    [imports("ui/button.tsx", "@tanstack/react-query")],
  ],
  [
    "nothing-outside-the-package",
    "a file of another package",
    [imports("ui/button.tsx", "../../../tl-dispatch/src/main")],
  ],
  ["nothing-outside-the-package", "an absolute path", [imports("ui/button.tsx", "/tmp/thing")]],
  [
    "nothing-outside-the-package",
    "a name every object holds",
    [imports("ui/button.tsx", "constructor")],
  ],
  [
    "nothing-outside-the-package",
    "a source importing the package's scripts",
    [imports("ui/button.tsx", "../../scripts/registry")],
  ],
  [
    "nothing-outside-the-package",
    "a test importing the package by its own name",
    [imports("ui/button.test.tsx", "@legion/ui/blocks/list-view")],
  ],
  [
    "through-the-index",
    "a relative import of another folder's index",
    [...listView("../../components/nav"), ...NAV],
  ],
  [
    "through-the-index",
    "a relative import from one flat file to another",
    [imports("ui/dialog.tsx", "./button"), BUTTON],
  ],
  [
    "through-the-index",
    "a test importing another folder's inner file",
    [
      imports("blocks/list-view/list-view.test.tsx", "../../components/nav/nav"),
      ...listView(),
      ...NAV,
    ],
  ],
  ["no-own-index", "a relative import of its own index", listView("./index")],
  [
    "no-own-index",
    "a registry name of its own folder",
    listView("#registry/legion/blocks/list-view"),
  ],
  ["one-index-at-the-root", "an index in a flat folder", [file("components/value/index.tsx")]],
  [
    "one-index-at-the-root",
    "an index inside a folder",
    [...NAV, file("components/nav/parts/index.ts")],
  ],
  ["one-index-at-the-root", "a folder with an index.tsx", [file("blocks/thing/index.tsx")]],
  ["one-index-at-the-root", "a folder with no index", [file("blocks/thing/thing.tsx")]],
  [
    "one-name-per-item",
    "a value and a block of one name",
    [file("components/value/count.tsx"), ...folder("blocks/count", file("blocks/count/count.tsx"))],
  ],
  [
    "no-cycles",
    "two blocks that import each other",
    [
      ...folder("blocks/a", imports("blocks/a/a.tsx", "#registry/legion/blocks/b")),
      ...folder("blocks/b", imports("blocks/b/b.tsx", "#registry/legion/blocks/a")),
    ],
  ],
  [
    "no-cycles",
    "a part and a value that import each other",
    [
      ...folder(
        "components/nav",
        imports("components/nav/nav.tsx", "#registry/legion/components/value/count")
      ),
      imports("components/value/count.tsx", "#registry/legion/components/nav"),
    ],
  ],
];

/** Imports the rules allow, each beside a rule it could be mistaken for. */
const ALLOWED: readonly [string, readonly SourceFile[]][] = [
  [
    "a block imports a part through its index, a value, ui/, lib/ and peers",
    [
      ...listView(
        "#registry/legion/components/nav",
        "#registry/legion/components/value/count",
        "#registry/legion/ui/button",
        "#registry/legion/lib/utils",
        "react",
        "@base-ui/react/dialog"
      ),
      ...NAV,
      file("components/value/count.tsx"),
      BUTTON,
      file("lib/utils.ts"),
    ],
  ],
  [
    "a folder's file imports its sibling",
    folder(
      "components/nav",
      imports("components/nav/nav.tsx", "./nav-row"),
      file("components/nav/nav-row.tsx")
    ),
  ],
  [
    "a test imports its own folder's index and test libraries",
    [
      ...NAV,
      imports("components/nav/nav.test.tsx", "./index", "bun:test", "@testing-library/react"),
    ],
  ],
  [
    "tests and their helpers import test helpers and the package's scripts",
    [
      imports("ui/button.test.tsx", "../test/setup", "../../scripts/registry"),
      imports("test/setup.ts", "../../scripts/registry"),
    ],
  ],
  ["a helper's test draws a part", [imports("styles/styles.test.ts", "../ui/button"), BUTTON]],
  [
    "a test's import makes no cycle",
    [
      ...folder("components/a", imports("components/a/a.tsx", "#registry/legion/components/b")),
      ...folder(
        "components/b",
        file("components/b/b.tsx"),
        imports("components/b/b.test.tsx", "#registry/legion/components/a")
      ),
    ],
  ],
  ["a stylesheet", [file("styles/theme.css")]],
];

describe("the UI package's tiers", () => {
  const files = packageFiles();
  const makeDirectory = temporaryDirectories("tiers");

  test("hold for every file of the package", () => {
    expect(tierViolations(files)).toEqual([]);
  });

  test("list the files git sees, each link as one, dangling or not", () => {
    const repository = makeDirectory();
    const root = join(repository, "src");
    const write = (path: string, text = "") => {
      mkdirSync(dirname(join(repository, path)), { recursive: true });
      writeFileSync(join(repository, path), text);
    };
    expect(spawnSync(["git", "init", "-q"], { cwd: repository }).exitCode).toBe(0);
    write(".gitignore", ".DS_Store\n");
    write("src/ui/button.tsx", "export {};");
    write("src/ui/.DS_Store");
    write("src/components/notes.md");
    write("src/blocks/.wip/wip.tsx");
    write("src/.ruff_cache/.gitignore", "# made by the tool\n*\n");
    write("src/.ruff_cache/0.1/cache");
    mkdirSync(join(root, "components/nav"), { recursive: true });
    symlinkSync("nav", join(root, "components/alias"));
    symlinkSync("nowhere.tsx", join(root, "ui/chip.tsx"));
    expect(packageFiles(root)).toEqual([
      { path: "blocks/.wip/wip.tsx", text: "" },
      { path: "components/alias", text: "", link: true },
      { path: "components/notes.md", text: "" },
      { path: "ui/button.tsx", text: "export {};" },
      { path: "ui/chip.tsx", text: "", link: true },
    ]);
  });

  test("UI_FILES names only files of ui/", () => {
    const missing = UI_FILES.filter((name) => !files.some(({ path }) => path === `ui/${name}.tsx`));
    expect(missing).toEqual([]);
  });

  for (const [rule, name, cases] of REFUSED) {
    test(`${rule} refuses ${name}`, () => {
      const rules = tierViolations(cases).map((violation) => violation.rule);
      expect([...new Set(rules)]).toEqual([rule]);
    });
  }

  for (const [name, cases] of ALLOWED) {
    test(`allow ${name}`, () => {
      expect(tierViolations(cases)).toEqual([]);
    });
  }

  test("each rule has a case it refuses, and a heading in tiers.md", () => {
    const guide = readFileSync(join(import.meta.dir, "tiers.md"), "utf8");
    const headings = [...guide.matchAll(/^## .*\(`([a-z-]+)`\)$/gm)].map((match) => match[1]);
    expect(headings).toEqual([...RULES]);
    expect([...new Set(REFUSED.map(([rule]) => rule))]).toEqual([...RULES]);
  });
});
