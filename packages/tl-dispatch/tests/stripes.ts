/** SU2's stripe: a left edge that a colour sets apart from the others. */
import { type CssDeclaration, varNames } from "./css";

/** A class without its variants and its important mark: `md:!h-10` gives `h-10`. */
export function utilityOf(word: string): string {
  let depth = 0;
  let start = 0;
  for (let at = 0; at < word.length; at += 1) {
    if (word[at] === "[" || word[at] === "(") depth += 1;
    if (word[at] === "]" || word[at] === ")") depth -= 1;
    if (word[at] === ":" && depth === 0) start = at + 1;
  }
  return word.slice(start).replace(/^!|!$/g, "");
}

/** The colours a left edge may take: the theme's neutral borders, the muted fill that a row
 *  card's edge takes, or none. */
const NEUTRAL_EDGE = new Set(["--border", "--sidebar-border", "--input", "--muted"]);
const LEFT_EDGE = /^border-(left|inline-start|inline)(-color)?$/;
const LEFT_COLOUR = /^border-(left|inline-start|inline)-color$/;
const LEFT_WIDTH = /^border-(left|inline-start|inline)-width$/;

/** Whether a left edge's colour, or its shorthand's, is coloured: a left edge may take only a
 *  neutral colour. */
export const colouredLeft = (property: string, value: string) =>
  LEFT_EDGE.test(property) && colouredEdge(property, value);

/** Whether an edge's colour, or a border shorthand's, is other than a neutral border or none. A
 *  shorthand's `*-width` token is its width, as `var(--border-width)` is. */
function colouredEdge(property: string, value: string): boolean {
  if (value === "transparent") return false;
  const names = varNames(value).filter((name) => !/^--tw-|-width$/.test(name));
  if (names.length === 0) return property.endsWith("-color") || /currentcolor/i.test(value);
  return names.some((name) => !NEUTRAL_EDGE.has(name));
}

/** Whether a `border-width` value gives the left edge a width the right edge lacks. */
function leftWidthOf(value: string): boolean {
  const sides = value.trim().split(/\s+/);
  const left = sides[sides.length === 1 ? 0 : sides.length === 4 ? 3 : 1];
  const right = sides[sides.length === 1 ? 0 : 1];
  return left !== undefined && left !== right && !/^0(px)?$/.test(left);
}

/** The classes that draw a left edge, those that colour every edge, those that give the left
 *  edge a neutral colour and those that give every edge one. */
export interface StripeParts {
  leftWidths: Set<string>;
  edgeColours: Set<string>;
  neutralLefts: Set<string>;
  neutralEdges: Set<string>;
}

export const noStripes = (): StripeParts => ({
  leftWidths: new Set(),
  edgeColours: new Set(),
  neutralLefts: new Set(),
  neutralEdges: new Set(),
});

/** Records what the class `name` gives the element's own edges, from one of its declarations. */
export function collectStripe(
  stripes: StripeParts,
  name: string,
  { property, value }: CssDeclaration
): void {
  if (LEFT_WIDTH.test(property) && !/^0(px)?$/.test(value)) stripes.leftWidths.add(name);
  if (property === "border-color") {
    (colouredEdge(property, value) ? stripes.edgeColours : stripes.neutralEdges).add(name);
  }
  if (LEFT_COLOUR.test(property) && !colouredEdge(property, value)) {
    stripes.neutralLefts.add(name);
  }
}

/** A class's variants: `md:hover:border-l-4` gives `md:hover:`. */
function variantOf(word: string): string {
  const at = word.lastIndexOf(utilityOf(word));
  return at > 0 ? word.slice(0, at).replace(/!$/, "") : "";
}

/**
 * Whether `words`, the classes of one element, draw a stripe. A left width draws one beside a
 * colour for every edge, unless a neutral left colour of its variant, or of none, overrides it.
 * With `bare`, a left width with no neutral colour draws one too: the edge then takes the text's
 * colour, as nothing in the app gives it the border's (the UI package's parts take it from
 * `data-slot`).
 */
export function drawsStripe(words: readonly string[], stripes: StripeParts, bare = false): boolean {
  return words.some((width) => {
    if (!stripes.leftWidths.has(width)) return false;
    const variant = variantOf(width);
    const covers = (set: Set<string>) =>
      words.some((word) => set.has(word) && [variant, ""].includes(variantOf(word)));
    if (covers(stripes.neutralLefts)) return false;
    if (words.some((word) => stripes.edgeColours.has(word))) return true;
    return bare && !covers(stripes.neutralEdges);
  });
}

/** The declarations of each rule of a stylesheet that give a left edge a width and every edge a
 *  colour, with no neutral left colour: the stripe `border-left-width: 4px; border-color: …`
 *  draws. */
export function stylesheetStripes(declarations: readonly CssDeclaration[]): CssDeclaration[] {
  const rules = new Map<string, CssDeclaration[]>();
  for (const declaration of declarations) {
    const key = declaration.context.join("\n");
    const rule = rules.get(key) ?? [];
    if (rule.length === 0) rules.set(key, rule);
    rule.push(declaration);
  }
  return [...rules.values()].flatMap((rule) => {
    const width = rule.find(
      ({ property, value }) =>
        (LEFT_WIDTH.test(property) && !/^0(px)?$/.test(value)) ||
        (property === "border-width" && leftWidthOf(value))
    );
    const coloured = rule.some(
      ({ property, value }) =>
        (property === "border-color" || property === "border") && colouredEdge(property, value)
    );
    const neutral = rule.some(
      ({ property, value }) => LEFT_COLOUR.test(property) && !colouredEdge(property, value)
    );
    return width !== undefined && coloured && !neutral ? [width] : [];
  });
}
