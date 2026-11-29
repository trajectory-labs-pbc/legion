/** SU2's stripe: a left edge that a colour sets apart from the others. */
import { variantOf } from "./class-words";
import { type CssDeclaration, split, varNames } from "./css";

/** The colours a left edge may take: the theme's neutral borders, the muted fill that a row
 *  card's edge takes, or none. */
const NEUTRAL_EDGE = new Set(["--border", "--sidebar-border", "--input", "--muted"]);
const LEFT_EDGE = /^border-(left|inline-start|inline)(-color)?$/;
const LEFT_COLOUR = /^border-(left|inline-start|inline)-color$/;
const LEFT_WIDTH = /^border-(left|inline-start|inline)-width$/;
const LEFT_SHORTHAND = /^border-(left|inline-start|inline)$/;
const WIDTH_TOKEN = /^(thin|medium|thick|[\d.]+[a-z%]*|var\(--[\w-]+-width\))$/i;
const ZERO = /^0(px)?$/;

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
  return left !== undefined && left !== right && !ZERO.test(left);
}

/** The classes that draw a left edge, those that take its width away, those that give every edge
 *  one width, those that colour every edge, those that give the left edge a neutral colour and
 *  those that give every edge one; and the classes whose declarations are important. */
export interface StripeParts {
  leftWidths: Set<string>;
  zeroLefts: Set<string>;
  resets: Set<string>;
  edgeColours: Set<string>;
  neutralLefts: Set<string>;
  neutralEdges: Set<string>;
  important: Set<string>;
}

export const noStripes = (): StripeParts => ({
  leftWidths: new Set(),
  zeroLefts: new Set(),
  resets: new Set(),
  edgeColours: new Set(),
  neutralLefts: new Set(),
  neutralEdges: new Set(),
  important: new Set(),
});

/** Records what `name`, a class or a stylesheet declaration, gives the element's own edges, from
 *  one of its declarations. */
export function collectStripe(
  stripes: StripeParts,
  name: string,
  { property, value, important }: CssDeclaration
): void {
  if (important) stripes.important.add(name);
  if (LEFT_WIDTH.test(property)) {
    (ZERO.test(value) ? stripes.zeroLefts : stripes.leftWidths).add(name);
  }
  if (property === "border-width" && leftWidthOf(value)) stripes.leftWidths.add(name);
  if (LEFT_SHORTHAND.test(property)) {
    // A left shorthand with no width gives the left edge `medium`, and one with no colour the text's.
    const tokens = split(value, " ").filter((token) => token !== "");
    const width = tokens.find((token) => WIDTH_TOKEN.test(token)) ?? "medium";
    (ZERO.test(width) ? stripes.zeroLefts : stripes.leftWidths).add(name);
    const colour = tokens.find(
      (token) => !WIDTH_TOKEN.test(token) && (token === "transparent" || varNames(token).length > 0)
    );
    if (colour !== undefined && !colouredEdge(property, colour)) {
      stripes.neutralLefts.add(name);
    }
  }
  if (property === "border") {
    stripes.resets.add(name);
    (colouredEdge(property, value) ? stripes.edgeColours : stripes.neutralEdges).add(name);
  }
  if (property === "border-color") {
    // Of two or three values the second is the left edge's, of four the fourth.
    const sides = split(value, " ").filter((side) => side !== "");
    const at = sides.length === 4 ? 3 : sides.length > 1 ? 1 : 0;
    const left = sides[at] ?? value;
    const others = sides.filter((_, index) => index !== at);
    if (sides.length > 1 && !colouredEdge(property, left)) {
      stripes.neutralLefts.add(name);
      const coloured = others.some((side) => colouredEdge(property, side));
      (coloured ? stripes.edgeColours : stripes.neutralEdges).add(name);
    } else {
      (colouredEdge(property, value) ? stripes.edgeColours : stripes.neutralEdges).add(name);
    }
  }
  if (LEFT_COLOUR.test(property) && !colouredEdge(property, value)) {
    stripes.neutralLefts.add(name);
  }
}

/**
 * The position among `words`, the classes of one element, of the left width that draws a stripe,
 * or -1. A left width draws one beside a colour for every edge, unless a zero left width, a
 * `border` shorthand (which gives every edge one width) or a neutral left colour of its variant,
 * or of none, beats it. Of two declarations for one edge, the important one wins, as CSS has it.
 * Of two equally important ones, with `ordered` (a stylesheet, whose words are positions) the
 * later wins; in a class list the order is Tailwind's, which puts `border-l-0` before
 * `border-l-4`, `border-color` before `border-left-color`, and an arbitrary `border` after the
 * other classes of its own variant but before a variant's (`md:`). With `bare`, a left width with
 * no neutral colour draws one too: the edge then takes the text's colour, as nothing in the app
 * gives it the border's (the UI package's parts take it from `data-slot`).
 */
function stripeAt(
  words: readonly string[],
  stripes: StripeParts,
  bare: boolean,
  ordered = false
): number {
  const strong = (word: string) => stripes.important.has(word);
  const beats = (a: string, b: string, tie: boolean) =>
    strong(a) !== strong(b) ? strong(a) : ordered ? Number(a) > Number(b) : tie;
  const colours = words.filter((word) => stripes.edgeColours.has(word));
  return words.findIndex((width) => {
    if (!stripes.leftWidths.has(width)) return false;
    const variant = variantOf(width);
    const covers = (set: Set<string>, wins: (word: string) => boolean) =>
      words.some((word) => set.has(word) && wins(word) && [variant, ""].includes(variantOf(word)));
    const widthTakenAway =
      covers(stripes.zeroLefts, (zero) => beats(zero, width, false)) ||
      covers(stripes.resets, (reset) => beats(reset, width, variantOf(reset) === variant));
    const neutralLeftWins = covers(stripes.neutralLefts, (left) =>
      colours.every((colour) => colour === left || beats(left, colour, true))
    );
    if (widthTakenAway || neutralLeftWins) return false;
    if (colours.length > 0) return true;
    return bare && !covers(stripes.neutralEdges, () => true);
  });
}

export const drawsStripe = (words: readonly string[], stripes: StripeParts, bare = false) =>
  stripeAt(words, stripes, bare) !== -1;

/** The declarations of each rule of a stylesheet that draw a stripe: a rule is one element, and
 *  each of its declarations a word of it, decided by `stripeAt` as a class list is. */
export function stylesheetStripes(declarations: readonly CssDeclaration[]): CssDeclaration[] {
  const rules = new Map<string, CssDeclaration[]>();
  for (const declaration of declarations) {
    const key = declaration.context.join("\n");
    const rule = rules.get(key) ?? [];
    if (rule.length === 0) rules.set(key, rule);
    rule.push(declaration);
  }
  return [...rules.values()].flatMap((rule) => {
    // A declaration's word is its position, which has no variant: every declaration of a rule
    // applies to the element as an unvarianted class does.
    const stripes = noStripes();
    const words = rule.map((declaration, index) => {
      collectStripe(stripes, `${index}`, declaration);
      return `${index}`;
    });
    const width = rule[stripeAt(words, stripes, false, true)];
    return width === undefined ? [] : [width];
  });
}
