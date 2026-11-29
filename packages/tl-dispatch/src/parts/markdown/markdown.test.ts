import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";

import { specificity, split } from "../../../tests/css";
import { PACKAGE_ROOT } from "../../../tests/source";

const MARKDOWN_CSS = readFileSync(join(PACKAGE_ROOT, "src/markdown.css"), "utf8");

/** Each selector of the stylesheet that sets `property`, or the margin shorthand for it. */
function selectorsSetting(property: string): string[] {
  const found: string[] = [];
  postcss.parse(MARKDOWN_CSS).walkRules((rule) => {
    const sets = rule.nodes.some(
      (node) => node.type === "decl" && [property, "margin", "margin-block"].includes(node.prop)
    );
    if (sets) found.push(...split(rule.selector, ","));
  });
  return found;
}

describe("the Markdown body's edges", () => {
  // A peek's spec that opened on a heading started 30 px lower than a peek's plain text did.
  test.each([
    ["margin-top", ":first-child"],
    ["margin-bottom", ":last-child"],
  ])("the rule that takes the %s off the %s outranks every block's own margin", (property, edge) => {
    const selectors = selectorsSetting(property);
    const edgeRule = selectors.find((selector) => selector.endsWith(`> ${edge}`));
    if (edgeRule === undefined) throw new Error(`no rule clears the ${edge}'s ${property}`);
    const others = selectors.filter((selector) => selector !== edgeRule);
    expect(others.some((selector) => selector.endsWith(" h2"))).toBe(true);
    for (const selector of others) {
      expect(specificity(edgeRule)).toBeGreaterThan(specificity(selector));
    }
  });
});
