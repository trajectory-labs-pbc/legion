import postcss, { AtRule, type Node, Rule } from "postcss";

/** A declaration, with the preludes of the blocks around it, outermost first. */
export interface CssDeclaration {
  property: string;
  /** The value without its important mark, which `important` holds. */
  value: string;
  important: boolean;
  context: readonly string[];
  line: number;
}

/** An at-rule that ends in `;` (`@import "x";`). */
export interface CssStatement {
  name: string;
  prelude: string;
  line: number;
}

export interface ParsedCss {
  declarations: CssDeclaration[];
  statements: CssStatement[];
}

/** An at-rule's prelude, its name in lower case; an `@property` name is read as a declaration's. */
function atRulePrelude(at: AtRule): string {
  const name = at.name.toLowerCase();
  const params = name === "property" ? unescapeCss(at.params).toLowerCase() : at.params;
  return `@${name} ${params}`.trim();
}

/** The preludes of the blocks around a node, outermost first, with whitespace collapsed. */
function contextOf(node: Node): string[] {
  const context: string[] = [];
  for (let at = node.parent; at !== undefined; at = at.parent) {
    const prelude =
      at instanceof Rule ? at.selector : at instanceof AtRule ? atRulePrelude(at) : undefined;
    if (prelude !== undefined) context.unshift(prelude.replace(/\s+/g, " "));
  }
  return context;
}

/** A CSS escape, as a regular expression's source: a backslash and 1 to 6 hex digits (the first
 *  group) with one optional whitespace, or a backslash and any other character (the second), but
 *  not a newline, which CSS does not escape. */
export const ESCAPE = String.raw`\\(?:([0-9a-fA-F]{1,6})\s?|([^\n\r\f]))`;

/** A CSS identifier with its escapes read: `\6c ayer` gives `layer`. An escape that names no
 *  character (0, a surrogate, past U+10FFFF) gives U+FFFD, as CSS reads it. */
export function unescapeCss(name: string): string {
  return name.replace(new RegExp(ESCAPE, "g"), (_, hex: string | undefined, character: string) => {
    if (hex === undefined) return character;
    const code = Number.parseInt(hex, 16);
    const none = code === 0 || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff;
    return String.fromCodePoint(none ? 0xfffd : code);
  });
}

/** A declaration as its stylesheet writes it, the important mark included. */
export const declarationText = ({ property, value, important }: CssDeclaration) =>
  `${property}: ${value}${important ? " !important" : ""}`;

/** The custom properties a value reads: `var(--a, var(--b))` gives `--a` and `--b`. */
/** A CSS property without its vendor prefix. */
export const unprefixed = (property: string) =>
  property.replace(/^-(webkit|moz|ms|epub)-/, "");

export function varNames(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1] as string);
}

/** Reads a stylesheet into its declarations and its at-rule statements, nesting included. */
export function parseCss(text: string): ParsedCss {
  const root = postcss.parse(text);
  const declarations: CssDeclaration[] = [];
  const statements: CssStatement[] = [];
  root.walkDecls((decl) => {
    declarations.push({
      property: unescapeCss(decl.prop).toLowerCase(),
      value: decl.value,
      important: decl.important === true,
      context: contextOf(decl),
      line: decl.source?.start?.line ?? 0,
    });
  });
  root.walkAtRules((rule) => {
    if (rule.nodes !== undefined) return;
    statements.push({ name: rule.name, prelude: rule.params, line: rule.source?.start?.line ?? 0 });
  });
  return { declarations, statements };
}

/** The string a CSS `@import`-like prelude names: `"x"`, `'x'` or `url(x)`. */
export function importedPath(prelude: string): string | undefined {
  const match = /^(?:url\(\s*)?(["'])(.*?)\1|^url\(\s*([^)"'\s]+)\s*\)/.exec(prelude);
  return match === null ? undefined : (match[2] ?? match[3]);
}

/** The parts of `text` between top-level `separator`s. */
export function split(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let part = "";
  for (const char of text) {
    // A class in an attribute selector holds commas too: `[class~="shadow-[0_0_0_1px_x,0_2px_y]"]`.
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth -= 1;
    if (char === separator && depth === 0) {
      parts.push(part.trim());
      part = "";
    } else part += char;
  }
  parts.push(part.trim());
  return parts;
}

/** A selector's specificity as one number: ids, then classes, then elements. `:where()` adds
 *  nothing, and `:is()`, `:not()` and `:has()` add their heaviest argument. An escaped character,
 *  as Tailwind's `\[` or `\:` in a class name, is part of the name, and a quoted value's text,
 *  as `[title="("]` holds, is not read. An argument whose parentheses do not balance ends with
 *  the selector. */
export function specificity(selector: string): number {
  let rest = selector.replace(new RegExp(ESCAPE, "g"), "x").replace(/"[^"]*"|'[^']*'/g, '""');
  let total = 0;
  for (let call = /:(where|is|not|has)\(/.exec(rest); call !== null; ) {
    const start = call.index + call[0].length;
    let end = start;
    let depth = 1;
    for (; depth > 0 && end < rest.length; end += 1) {
      if (rest[end] === "(") depth += 1;
      if (rest[end] === ")") depth -= 1;
    }
    if (call[1] !== "where") {
      const argument = rest.slice(start, depth === 0 ? end - 1 : end);
      total += Math.max(...split(argument, ",").map(specificity));
    }
    rest = `${rest.slice(0, call.index)} ${rest.slice(end)}`;
    call = /:(where|is|not|has)\(/.exec(rest);
  }
  const take = (pattern: RegExp) => {
    const found = rest.match(pattern)?.length ?? 0;
    rest = rest.replace(pattern, " ");
    return found;
  };
  const attributes = take(/\[[^\]]*\]/g);
  const elements = take(/::[\w-]+/g);
  const ids = take(/#[\w-]+/g);
  const marks = attributes + take(/[.:][\w-]+/g);
  return total + ids * 1e6 + marks * 1e3 + elements + take(/[a-z][\w-]*/gi);
}
