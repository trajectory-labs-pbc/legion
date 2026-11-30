import { readFileSync } from "node:fs";
import { compile } from "@tailwindcss/node";

import { type ParsedCss, parseCss, specificity, split } from "./css";
import { APP_STYLESHEET, SRC_DIR } from "./source";

const compiler = compile(readFileSync(APP_STYLESHEET, "utf8"), {
  base: SRC_DIR,
  onDependency: () => {},
});

const INTERACTIVE = /:(hover|focus|focus-visible|focus-within|active|visited)\b/;

export interface CascadeOptions {
  /** A pseudo-element of the element (`::marker`) to read in its place. */
  pseudo?: string;
  /** A stylesheet the page loads after the app's own, such as the editor library's. */
  after?: string;
}

/** The declaration that wins, and which of the asked properties it sets. */
export interface Winner {
  property: string;
  value: string;
}

const built = new Map<string, { app: ParsedCss; layers: string[] }>();
const parsedAfter = new Map<string, ParsedCss>();

/** The app's stylesheet built for the classes on the page, parsed, once for each set of classes. */
async function appStylesheet(): Promise<{ app: ParsedCss; layers: string[] }> {
  const classes = new Set<string>();
  for (const marked of document.querySelectorAll("[class]")) {
    for (const name of marked.classList) classes.add(name);
  }
  const key = [...classes].sort().join(" ");
  const kept = built.get(key);
  if (kept !== undefined) return kept;
  const app = parseCss((await compiler).build([...classes]));
  const layers = app.statements
    .filter((statement) => statement.name === "layer")
    .flatMap((statement) => split(statement.prelude, ","));
  const fresh = { app, layers };
  built.set(key, fresh);
  return fresh;
}

/**
 * The declaration the cascade gives `element` among `properties` at rest, from the app's own
 * stylesheet built for the classes on the page, then `after`: no hover, focus or visited rule,
 * and no media, supports or container query. An important declaration outranks every other.
 * Inheritance is not followed.
 */
export async function cascadeWinner(
  element: Element,
  properties: readonly string[],
  { pseudo, after }: CascadeOptions = {}
): Promise<Winner | undefined> {
  const { app, layers } = await appStylesheet();
  let extra: ParsedCss | undefined;
  if (after !== undefined) {
    extra = parsedAfter.get(after) ?? parseCss(after);
    parsedAfter.set(after, extra);
  }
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
  const declarations = [...app.declarations, ...(extra?.declarations ?? [])];
  const winners = declarations.flatMap((declaration, order) => {
    if (!properties.includes(declaration.property)) return [];
    if (declaration.context.some((prelude) => /^@(media|supports|container)/.test(prelude))) {
      return [];
    }
    const selectors = split(declaration.context.at(-1) ?? "", ",").filter(matches);
    if (selectors.length === 0) return [];
    const weight = Math.max(...selectors.map(specificity));
    const important = declaration.value.endsWith("!important");
    const value = declaration.value.replace(/\s*!important$/, "");
    return [
      {
        winner: { property: declaration.property, value },
        rank: [important ? 1 : 0, layerRank(declaration.context), weight, order],
      },
    ];
  });
  winners.sort((a, b) => {
    for (let at = 0; at < 4; at += 1) {
      const step = (a.rank[at] ?? 0) - (b.rank[at] ?? 0);
      if (step !== 0) return step;
    }
    return 0;
  });
  return winners.at(-1)?.winner;
}

/** The custom properties the app's stylesheet registers as not inherited (`@property` with
 *  `inherits: false`), such as Tailwind's `--tw-leading`. */
export async function uninheritedProperties(): Promise<ReadonlySet<string>> {
  const { app } = await appStylesheet();
  const names = app.declarations.flatMap((declaration) => {
    const rule = declaration.context.at(-1) ?? "";
    return declaration.property === "inherits" &&
      declaration.value === "false" &&
      rule.startsWith("@property ")
      ? [rule.slice("@property ".length).trim()]
      : [];
  });
  return new Set(names);
}

/**
 * The value the cascade gives `element` for `property` at rest, from the app's own stylesheet built
 * for the classes on the page: no hover, focus or visited rule, and no media query. With `pseudo`
 * (`::marker`), the value of that pseudo-element of `element`. Inheritance is not followed: a
 * property no rule sets on the element is undefined.
 */
export async function restingValue(
  element: Element,
  properties: readonly string[],
  options: CascadeOptions = {}
): Promise<string | undefined> {
  return (await cascadeWinner(element, properties, options))?.value;
}
