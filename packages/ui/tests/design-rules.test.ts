import { expect, test } from "bun:test";
import { join } from "node:path";
import { designRules, ROW_FILE, RULES } from "../src/test/design-rules";
import { uiSourceFiles } from "../src/test/source";

const STYLES = join(import.meta.dir, "../src/styles");
const { designViolations } = designRules({
  stylesheet: join(STYLES, "globals.css"),
  theme: join(STYLES, "theme.css"),
});

/** The rules that hold in this package as in the app. Of the others, the type and the height
 *  rules read the app's recipes, and the focus rule waits for the inset edge's exemption. */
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

test("the package's files keep the rules that hold in both packages", async () => {
  const files = uiSourceFiles();
  // A row block that moves leaves the rule's reach, so the rule must still find both.
  expect(files.filter((file) => ROW_FILE.test(file.path)).length).toBe(2);
  const found = await designViolations(files);
  expect(found.filter((violation) => BOTH_PACKAGES.includes(violation.rule))).toEqual([]);
}, 60_000);
