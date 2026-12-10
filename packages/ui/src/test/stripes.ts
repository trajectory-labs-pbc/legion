/** SU2's stripe: a left edge that a colour sets apart from the others. */
import { cn } from "#registry/legion/lib/utils";
import { allSure, type ClassWord, type ElementWords } from "./class-expressions";
import { variantOf } from "./class-words";
import { type CssDeclaration, specificity, split, unprefixed, varNames } from "./css";

/** The colours a left edge may take: the theme's neutral borders, the muted fill that a row
 *  card's edge takes, or none. */
const NEUTRAL_EDGE = new Set(["--border", "--sidebar-border", "--input", "--muted"]);
// `border-inline` and its width set the left edge too; a right-edge reset is not read. `start` is
// WebKit's older name for the inline start edge (`-webkit-border-start`).
const LEFT = "border-(?:left|inline-start|inline|start)";
const LEFT_SHORTHAND = new RegExp(`^${LEFT}$`);
const LEFT_COLOUR = new RegExp(`^${LEFT}-color$`);
const LEFT_WIDTH = new RegExp(`^${LEFT}-width$`);
const WIDTH_TOKEN = /^(thin|medium|thick|[\d.]+[a-z%]*|var\(--[\w-]+-width(,.*)?\))$/i;
const STYLE_TOKEN = /^(none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/i;
const ZERO = /^0(px)?$/;

/** Whether a left edge's colour, or its shorthand's, is coloured: a left edge may take only a
 *  neutral colour. */
export const colouredLeft = (property: string, value: string) =>
  (LEFT_SHORTHAND.test(property) || LEFT_COLOUR.test(property)) && colouredEdge(property, value);

/** Whether a left edge is wider than one border, as `border-l-2` draws, whatever its colour. */
export const wideLeft = (property: string, value: string) =>
  LEFT_WIDTH.test(property) &&
  !ZERO.test(value) &&
  !/^(var\(--border-width\)|1px|thin)$/.test(value);

/** Whether an edge's colour, or a border shorthand's, is other than a neutral border or none. A
 *  shorthand's `*-width` token is its width, as `var(--border-width)` is. */
function colouredEdge(property: string, value: string): boolean {
  if (value === "transparent") return false;
  const names = varNames(value).filter((name) => !/^--tw-|-width$/.test(name));
  if (names.length === 0) return property.endsWith("-color") || /currentcolor/i.test(value);
  return names.some((name) => !NEUTRAL_EDGE.has(name));
}

/** A value's parts between any whitespace, a `var()` with a fallback being one. */
const partsOf = (value: string) =>
  split(value.replace(/\s+/g, " "), " ").filter((part) => part !== "");

/** A box value's sides, and which of them are the left and right edges': the left is the second
 *  of two or three values and the fourth of four, the right the second of two or more. */
function sidesOf(value: string): { sides: string[]; left: number; right: number } {
  const sides = partsOf(value);
  const right = sides.length > 1 ? 1 : 0;
  return { sides, left: sides.length === 4 ? 3 : right, right };
}

/** Whether a `border-width` value gives the left edge a width of its own: one the right edge lacks,
 *  or the right edge's where the top edge's differs, as `0 4px` gives. Nothing reads a reset of the
 *  right edge, which would leave that width to the left alone. */
function leftWidthOf(value: string): boolean {
  const { sides, left, right } = sidesOf(value);
  const width = sides[left];
  return width !== undefined && (width !== sides[right] || width !== sides[0]) && !ZERO.test(width);
}

/** The classes that draw a left edge, those that take its width away (a zero left width, a
 *  `border` shorthand, a `border-width` whose left width is the top and right edges', or a left
 *  shorthand that draws no edge), those that colour an edge, those that give the left edge a
 *  neutral colour and those that give every edge one; the classes whose declarations are
 *  important; and each one's selector weight and position in the CSS. */
export const noStripes = () => ({
  leftWidths: new Set<string>(),
  leftResets: new Set<string>(),
  edgeColours: new Set<string>(),
  neutralLefts: new Set<string>(),
  neutralEdges: new Set<string>(),
  important: new Set<string>(),
  weight: new Map<string, number>(),
  position: new Map<string, number>(),
});

export type StripeParts = ReturnType<typeof noStripes>;

/** Records what `name`, a class or a stylesheet declaration, gives the element's own edges, from
 *  one of its declarations. */
export function collectStripe(
  stripes: StripeParts,
  name: string,
  { property, value, important, context }: CssDeclaration
): void {
  if (!stripes.position.has(name)) stripes.position.set(name, stripes.position.size);
  if (!stripes.weight.has(name)) {
    const selector = context.filter((prelude) => !prelude.startsWith("@")).pop() ?? "";
    stripes.weight.set(name, specificity(selector));
  }
  if (important) stripes.important.add(name);
  const plain = unprefixed(property);
  if (LEFT_WIDTH.test(plain)) {
    (ZERO.test(value) ? stripes.leftResets : stripes.leftWidths).add(name);
  }
  // A `border-width` with no left width of its own gives the left edge the right edge's.
  if (property === "border-width") {
    (leftWidthOf(value) ? stripes.leftWidths : stripes.leftResets).add(name);
  }
  if (LEFT_SHORTHAND.test(plain)) {
    // A left shorthand with no width gives the left edge `medium`, and one with no colour the
    // text's; no style, or a `none` or `hidden` one, gives it no width at all.
    const tokens = partsOf(value);
    const width = tokens.find((token) => WIDTH_TOKEN.test(token)) ?? "medium";
    const style = tokens.find((token) => STYLE_TOKEN.test(token)) ?? "none";
    const drawn = !/^(none|hidden)$/i.test(style) && !ZERO.test(width);
    (drawn ? stripes.leftWidths : stripes.leftResets).add(name);
    const colour = tokens.find(
      (token) => !WIDTH_TOKEN.test(token) && (token === "transparent" || varNames(token).length > 0)
    );
    if (colour === undefined) {
      if (drawn) stripes.edgeColours.add(name);
    } else if (!colouredEdge(property, colour)) {
      stripes.neutralLefts.add(name);
    }
  }
  if (property === "border") {
    stripes.leftResets.add(name);
    (colouredEdge(property, value) ? stripes.edgeColours : stripes.neutralEdges).add(name);
  }
  if (property === "border-color") {
    // Each side is read alone: a neutral left value is a neutral left colour, and any coloured
    // side colours an edge.
    const { sides, left } = sidesOf(value);
    if (!colouredEdge(property, sides[left] ?? "")) stripes.neutralLefts.add(name);
    const coloured = sides.some((side) => colouredEdge(property, side));
    (coloured ? stripes.edgeColours : stripes.neutralEdges).add(name);
  }
  if (LEFT_COLOUR.test(plain) && !colouredEdge(property, value)) {
    stripes.neutralLefts.add(name);
  }
}

/** Whether cn keeps the word of the class at `index` when it merges the classes of that class's
 *  call that `others` takes with it: tailwind-merge drops a class that a later class of the same
 *  call overrides, with its modifiers as cn reads them. A copy of the class that a condition
 *  holds is left out, so the answer is the call's when the condition fails, its worst case:
 *  where the call's other classes leave the sure copy, cn keeps the class either way, the sure
 *  copy when the condition fails and the later copy when it holds. A class of no `cn` or
 *  `twMerge` call is kept. */
function keeps(
  element: ElementWords,
  index: number,
  others: (word: ClassWord) => boolean
): boolean {
  const found = element[index];
  if (found?.merge === undefined) return true;
  const call = element.filter(
    (word, position) =>
      word.merge === found.merge &&
      (position === index || (others(word) && (word.sure || word.word !== found.word)))
  );
  return cn(...call.map(({ word }) => word))
    .split(" ")
    .includes(found.word);
}

const isSure = (word: ClassWord) => word.sure;
const everyClass = () => true;

/**
 * The position among an element's words of the left width that draws a stripe, or -1. A left width
 * draws one beside a class that colours an edge, unless a zero left width, a `border` shorthand, a
 * `border-width` whose left width is the top and right edges', a left shorthand that draws no edge,
 * or a neutral left colour, of its variant or of none, beats it.
 * Of two declarations for one edge, the important one wins, as CSS has it; of two equally
 * important ones, the one whose selector is heavier, as a `:hover` one is; and of two equally
 * heavy ones the later in the CSS: a stylesheet's order, or the order Tailwind compiles the classes
 * in. With `bare`, a left width with no neutral colour draws one too: the edge then takes the
 * text's colour, as nothing in the app gives it the border's (the UI package's parts take it from
 * `data-slot`). A zero left width or a neutral left colour counts only among the `sure` words: one
 * that a condition holds may be absent. A class that cn drops counts for none (`keeps`): a left
 * width or a colour when the sure classes of its call drop it, and a reset or a neutral left colour
 * when any class of its call may, but for a copy of it under a condition.
 */
function stripeAt(element: ElementWords, stripes: StripeParts, bare: boolean): number {
  const strong = (word: string) => stripes.important.has(word);
  const at = (word: string) => stripes.position.get(word) ?? -1;
  const weight = (word: string) => stripes.weight.get(word) ?? 0;
  const beats = (a: string, b: string) => {
    if (strong(a) !== strong(b)) return strong(a);
    if (weight(a) !== weight(b)) return weight(a) > weight(b);
    return at(a) > at(b);
  };
  const kept = (set: Set<string>, others: (word: ClassWord) => boolean) =>
    element.filter((found, index) => set.has(found.word) && keeps(element, index, others));
  const words = (found: ClassWord[]) => found.map(({ word }) => word);
  const colours = words(kept(stripes.edgeColours, isSure));
  const resets = words(kept(stripes.leftResets, everyClass).filter(isSure));
  const neutralLefts = words(kept(stripes.neutralLefts, everyClass).filter(isSure));
  return element.findIndex(({ word: width }, index) => {
    if (!stripes.leftWidths.has(width) || !keeps(element, index, isSure)) return false;
    const ofVariant = (word: string) => [variantOf(width), ""].includes(variantOf(word));
    const widthTakenAway = resets.some((reset) => ofVariant(reset) && beats(reset, width));
    const neutralLeftWins = neutralLefts.some(
      (left) => ofVariant(left) && colours.every((colour) => colour === left || beats(left, colour))
    );
    if (widthTakenAway || neutralLeftWins) return false;
    if (colours.length > 0) return true;
    // A neutral edge under a condition counts:
    // `cn("border-l-2", on && "border-border")` is allowed.
    return bare && !element.some(({ word }) => stripes.neutralEdges.has(word) && ofVariant(word));
  });
}

export const drawsStripe = (element: ElementWords, stripes: StripeParts, bare: boolean) =>
  stripeAt(element, stripes, bare) !== -1;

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
    rule.forEach((declaration, index) => {
      collectStripe(stripes, `${index}`, declaration);
    });
    const words = rule.map((_, index) => `${index}`);
    const width = rule[stripeAt(allSure(words), stripes, false)];
    return width === undefined ? [] : [width];
  });
}
