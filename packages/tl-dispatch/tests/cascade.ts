import { readFileSync } from "node:fs";
import { compile } from "@tailwindcss/node";

import { parseCss, specificity, split } from "./css";
import { APP_STYLESHEET, SRC_DIR } from "./source";

const compiler = compile(readFileSync(APP_STYLESHEET, "utf8"), {
  base: SRC_DIR,
  onDependency: () => {},
});

const INTERACTIVE = /:(hover|focus|focus-visible|focus-within|active|visited)\b/;

/**
 * The value the cascade gives `element` for `property` at rest, from the app's own stylesheet built
 * for the classes on the page: no hover, focus or visited rule, and no media query. With `pseudo`
 * (`::marker`), the value of that pseudo-element of `element`. Inheritance is not followed: a
 * property no rule sets on the element is undefined.
 */
export async function restingValue(
  element: Element,
  properties: readonly string[],
  { pseudo }: { pseudo?: string } = {}
): Promise<string | undefined> {
  const classes = new Set<string>();
  for (const marked of document.querySelectorAll("[class]")) {
    for (const name of marked.classList) classes.add(name);
  }
  const { declarations, statements } = parseCss((await compiler).build([...classes]));
  const layers = statements
    .filter((statement) => statement.name === "layer")
    .flatMap((statement) => split(statement.prelude, ","));
  // An unlayered rule outranks every layer; a later layer outranks an earlier one.
  const layerRank = (context: readonly string[]) => {
    const layer = context.find((prelude) => prelude.startsWith("@layer "))?.slice(7);
    return layer === undefined ? layers.length : layers.indexOf(layer);
  };
  const matches = (selector: string) => {
    if (selector.startsWith("@") || INTERACTIVE.test(selector)) return false;
    if (pseudo === undefined) return !selector.includes("::") && element.matches(selector);
    return selector.endsWith(pseudo) && element.matches(selector.slice(0, -pseudo.length));
  };
  const winners = declarations.flatMap((declaration, order) => {
    if (!properties.includes(declaration.property)) return [];
    if (declaration.context.some((prelude) => /^@(media|supports|container)/.test(prelude))) {
      return [];
    }
    const selectors = split(declaration.context.at(-1) ?? "", ",").filter(matches);
    if (selectors.length === 0) return [];
    const weight = Math.max(...selectors.map(specificity));
    return [{ value: declaration.value, rank: [layerRank(declaration.context), weight, order] }];
  });
  winners.sort((a, b) => {
    for (let at = 0; at < 3; at += 1) {
      const step = (a.rank[at] ?? 0) - (b.rank[at] ?? 0);
      if (step !== 0) return step;
    }
    return 0;
  });
  return winners.at(-1)?.value;
}
