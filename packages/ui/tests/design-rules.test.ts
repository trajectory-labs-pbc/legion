import { beforeAll, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { type DesignViolation, designRules, RULES } from "../src/test/design-rules";
import { filesUnder, TEST } from "../src/test/source";

const ROOT = join(import.meta.dir, "..");
const ROWS = /^src\/blocks\/(list-row|group-header)\/[^/]+\.tsx$/;
const { designViolations } = designRules({
  stylesheet: join(ROOT, "src/styles/globals.css"),
  doors: { format: /^src\/lib\/format\.ts$/ },
  rows: ROWS,
  slotEdges: true,
});

/** The package's scripts and stylesheets: tests, test helpers and cn's generated tables left out.
 *  The tables hold class names as data, as Tailwind is told too. */
const sources = () =>
  filesUnder(ROOT, "src").filter(
    (file) =>
      !TEST.test(file.path) &&
      !file.path.startsWith("src/test/") &&
      file.path !== "src/lib/cn-tables.ts"
  );

/** The rules that hold in this package as in the app. Of the others, the type, the height and
 *  the spacing rules read the app's recipes, the parts draw the native controls, and the focus
 *  rule waits for the inset edge's exemption. */
const BOTH_PACKAGES: readonly string[] = [
  RULES.stripe,
  RULES.rowHeight,
  RULES.effect,
  RULES.storage,
  RULES.clipboard,
  RULES.format,
  RULES.heading,
  RULES.textLeaf,
  RULES.breakAll,
];

/** A file at a place of this package, and the rules it breaks. */
const PLACED: readonly [string, string, readonly string[]][] = [
  ["src/lib/format.ts", "new Intl.NumberFormat();\nat.toLocaleString();", []],
  [
    "src/components/when/when.tsx",
    'at.toDateString();\nlocalStorage.getItem("k");\n<h2>x</h2>;',
    [RULES.heading, RULES.format, RULES.storage],
  ],
  ["src/blocks/list-row/list-row.tsx", '<div className="h-14" />;', [RULES.rowHeight]],
  ["src/ui/stripe.tsx", '<p className="border-l border-l-primary" />;', [RULES.stripe]],
];

describe("design rules", () => {
  test("the package's files keep the rules that hold in both packages", async () => {
    const files = sources();
    // A row block that moves leaves the rule's reach, so the rule must still find both.
    expect(files.filter((file) => ROWS.test(file.path)).length).toBe(2);
    const found = await designViolations(files);
    expect(found.filter((violation) => BOTH_PACKAGES.includes(violation.rule))).toEqual([]);
  }, 60_000);

  let found: DesignViolation[] = [];
  beforeAll(async () => {
    found = await designViolations(PLACED.map(([path, text]) => ({ path, text })));
  }, 60_000);

  test.each(PLACED)("%s: %s", (path, _text, rules) => {
    const broken = found.filter((violation) => violation.file === path);
    expect(broken.map((violation) => violation.rule)).toEqual([...rules]);
  });
});
