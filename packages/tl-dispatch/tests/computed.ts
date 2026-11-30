// The box a stylesheet gives an element in px, resolved as a browser resolves it: the cascade's
// winner (cascade.ts), inheritance, custom properties, and `calc()` over px, rem and em. happy-dom
// computes no Tailwind stylesheet, so a test that compares two bodies' boxes reads them here.
import { type CascadeOptions, cascadeWinner, uninheritedProperties } from "./cascade";
import { split } from "./css";

/** What a box property can be compared by. */
export type BoxProperty =
  | "font-size"
  | "line-height"
  | "font-weight"
  | "margin-top"
  | "margin-bottom"
  | "padding-top"
  | "padding-bottom"
  | "padding-left"
  | "padding-right"
  | "border-top-width"
  | "border-bottom-width"
  | "border-left-width";

const ROOT_PX = 16;
const INHERITED: ReadonlySet<BoxProperty> = new Set(["font-size", "line-height", "font-weight"]);
const WEIGHTS: Readonly<Record<string, number>> = { normal: 400, bold: 700 };
const BORDER_KEYWORDS: Readonly<Record<string, number>> = { thin: 1, medium: 3, thick: 5 };

/** A side's longhand, and each shorthand that sets it with the index of its part (`[top, right,
 *  bottom, left]` for a four-part one, `[start, end]` for a two-part logical one). */
interface Side {
  readonly longhands: readonly string[];
  readonly shorthands: readonly (readonly [string, (parts: readonly string[]) => string])[];
}

/** A four-part shorthand's side: one part for all four, two for the block and inline sides, three
 *  for top, the inline sides and bottom. */
const four = (at: 0 | 1 | 2 | 3) => (parts: readonly string[]) =>
  parts.at(at) ?? parts.at(at === 3 ? 1 : 0) ?? parts.at(0) ?? "0";
const pair = (at: 0 | 1) => (parts: readonly string[]) => parts.at(at) ?? parts.at(0) ?? "0";
/** A border shorthand's width: its first part that is a length. */
const borderWidth = (parts: readonly string[]) =>
  parts.find((part) => /^(-?[\d.]|calc|var|thin|medium|thick)/.test(part)) ??
  (parts.includes("none") ? "0" : "medium");

function box(name: "margin" | "padding", side: "top" | "bottom" | "left" | "right"): Side {
  const axis = side === "top" || side === "bottom" ? "block" : "inline";
  const end = side === "bottom" || side === "right";
  const index = { top: 0, right: 1, bottom: 2, left: 3 } as const;
  return {
    longhands: [`${name}-${side}`, `${name}-${axis}-${end ? "end" : "start"}`],
    shorthands: [
      [`${name}-${axis}`, pair(end ? 1 : 0)],
      [name, four(index[side])],
    ],
  };
}

function border(side: "top" | "bottom" | "left"): Side {
  const logical = side === "left" ? "inline-start" : side === "top" ? "block-start" : "block-end";
  const axis = side === "left" ? "inline" : "block";
  const index = { top: 0, bottom: 2, left: 3 } as const;
  return {
    longhands: [`border-${side}-width`, `border-${logical}-width`],
    shorthands: [
      [`border-${axis}-width`, pair(side === "bottom" ? 1 : 0)],
      ["border-width", four(index[side])],
      [`border-${side}`, borderWidth],
      [`border-${logical}`, borderWidth],
      [`border-${axis}`, borderWidth],
      ["border", borderWidth],
    ],
  };
}

const SIDES: Readonly<Partial<Record<BoxProperty, Side>>> = {
  "margin-top": box("margin", "top"),
  "margin-bottom": box("margin", "bottom"),
  "padding-top": box("padding", "top"),
  "padding-bottom": box("padding", "bottom"),
  "padding-left": box("padding", "left"),
  "padding-right": box("padding", "right"),
  "border-top-width": border("top"),
  "border-bottom-width": border("bottom"),
  "border-left-width": border("left"),
};

/** The value `element` declares for `property`, from its longhand or the shorthand that won. */
async function declared(
  element: Element,
  property: BoxProperty,
  options: CascadeOptions
): Promise<string | undefined> {
  const side = SIDES[property];
  if (side === undefined) return (await cascadeWinner(element, [property], options))?.value;
  const names = [...side.longhands, ...side.shorthands.map(([name]) => name)];
  const winner = await cascadeWinner(element, names, options);
  if (winner === undefined) return undefined;
  const shorthand = side.shorthands.find(([name]) => name === winner.property);
  if (shorthand === undefined) return winner.value;
  return shorthand[1](split(winner.value.replace(/\s+/g, " "), " ").filter(Boolean));
}

/** A custom property's value at `element`: its own, or, unless it is registered as not
 *  inherited, its nearest ancestor's. */
async function custom(
  element: Element,
  name: string,
  options: CascadeOptions
): Promise<string | undefined> {
  const inherits = !(await uninheritedProperties()).has(name);
  for (let at: Element | null = element; at !== null; at = inherits ? at.parentElement : null) {
    const found = (await cascadeWinner(at, [name], options))?.value;
    if (found !== undefined) return substitute(found, at, options);
  }
  return undefined;
}

/** `value` with each `var()` in it replaced by what it names at `element`, or its fallback. */
async function substitute(value: string, element: Element, options: CascadeOptions) {
  let rest = value;
  for (let start = rest.indexOf("var("); start !== -1; start = rest.indexOf("var(")) {
    let end = start + 4;
    for (let depth = 1; depth > 0; end += 1) {
      if (rest[end] === "(") depth += 1;
      if (rest[end] === ")") depth -= 1;
      if (end > rest.length) throw new Error(`an open var() in ${value}`);
    }
    const [name = "", ...fallback] = split(rest.slice(start + 4, end - 1), ",");
    const found = (await custom(element, name.trim(), options)) ?? fallback.join(",").trim();
    rest = `${rest.slice(0, start)}${found}${rest.slice(end)}`;
  }
  return rest.trim();
}

/** A number and whether it was a length, so a line height's bare number multiplies the size. */
interface Amount {
  px: number;
  bare: boolean;
}

/** Evaluates a length: px, rem, em (against `em`), a bare number, and `calc()` of them. */
function evaluate(text: string, em: number): Amount {
  const tokens = text.replace(/calc\(/g, "(").match(/-?[\d.]+[a-z%]*|[-+*/()]/g) ?? [];
  let at = 0;
  let bare = true;
  const unit = (token: string): number => {
    const match = /^(-?[\d.]+)([a-z%]*)$/.exec(token);
    if (match === null) throw new Error(`not a length: ${token} in ${text}`);
    const number = Number(match[1]);
    switch (match[2]) {
      case "":
        return number;
      case "px":
        bare = false;
        return number;
      case "rem":
        bare = false;
        return number * ROOT_PX;
      case "em":
        bare = false;
        return number * em;
      case "%":
        bare = false;
        return (number / 100) * em;
      default:
        throw new Error(`a unit this resolver does not read: ${token} in ${text}`);
    }
  };
  const primary = (): number => {
    const token = tokens[at++];
    if (token === "(") {
      const inside = sum();
      at += 1;
      return inside;
    }
    if (token === "-") return -primary();
    if (token === undefined) throw new Error(`a length ends early: ${text}`);
    return unit(token);
  };
  const product = (): number => {
    let value = primary();
    for (let op = tokens[at]; op === "*" || op === "/"; op = tokens[at]) {
      at += 1;
      value = op === "*" ? value * primary() : value / primary();
    }
    return value;
  };
  const sum = (): number => {
    let value = product();
    for (let op = tokens[at]; op === "+" || op === "-"; op = tokens[at]) {
      at += 1;
      value = op === "+" ? value + product() : value - product();
    }
    return value;
  };
  const px = sum();
  return { px: Math.round(px * 100) / 100, bare };
}

/** The value `property` computes to on `element`, in px (a weight as its number). */
export async function computedPx(
  element: Element,
  property: BoxProperty,
  options: CascadeOptions = {}
): Promise<number | "normal"> {
  const parent = element.parentElement;
  const inherit = () =>
    property === "line-height"
      ? inheritedLineHeight(element, options)
      : parent === null
        ? initial(property)
        : computedPx(parent, property, options);
  const raw = await declared(element, property, options);
  if (raw === undefined || raw === "inherit" || raw === "unset") {
    return INHERITED.has(property) ? inherit() : initial(property);
  }
  if (raw === "initial") return initial(property);
  const value = await substitute(raw, element, options);
  if (value === "inherit") return inherit();
  if (property === "font-weight") return WEIGHTS[value] ?? Number(value);
  if (value === "normal") return "normal";
  if (value === "none" || value === "auto") return 0;
  const keyword = BORDER_KEYWORDS[value];
  if (keyword !== undefined) return keyword;
  if (property === "font-size") {
    const parentSize = parent === null ? ROOT_PX : await computedPx(parent, "font-size", options);
    return evaluate(value, typeof parentSize === "number" ? parentSize : ROOT_PX).px;
  }
  const size = await computedPx(element, "font-size", options);
  const em = typeof size === "number" ? size : ROOT_PX;
  const amount = evaluate(value, em);
  if (property === "line-height" && amount.bare) return Math.round(amount.px * em * 100) / 100;
  return amount.px;
}

/** The line height `element` inherits: a bare number is inherited as the number, and multiplies
 *  the element's own size; a length is inherited as the length its declarer computed. */
async function inheritedLineHeight(
  element: Element,
  options: CascadeOptions
): Promise<number | "normal"> {
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const raw = await declared(at, "line-height", options);
    if (raw === undefined || raw === "inherit" || raw === "unset") continue;
    const value = await substitute(raw, at, options);
    if (value === "inherit") continue;
    if (value === "normal" || raw === "initial") return "normal";
    const size = await computedPx(element, "font-size", options);
    const own = typeof size === "number" ? size : ROOT_PX;
    if (evaluate(value, own).bare) return Math.round(evaluate(value, own).px * own * 100) / 100;
    return computedPx(at, "line-height", options);
  }
  return "normal";
}

function initial(property: BoxProperty): number | "normal" {
  if (property === "font-size") return ROOT_PX;
  if (property === "line-height") return "normal";
  if (property === "font-weight") return 400;
  return 0;
}

/** Each of `properties` on `element`, computed. */
export async function computedBox(
  element: Element,
  properties: readonly BoxProperty[],
  options: CascadeOptions = {}
): Promise<Record<string, number | "normal">> {
  const entries = await Promise.all(
    properties.map(async (property) => [property, await computedPx(element, property, options)])
  );
  return Object.fromEntries(entries);
}
