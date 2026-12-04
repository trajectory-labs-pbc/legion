import { readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import ts from "typescript";

import {
  allSure,
  checkerOf,
  classWords,
  expressionWords,
  isClassExpression,
} from "./class-expressions";
import { utilityOf } from "./class-words";
import { CHECK_SIZES, CONTROL_HEIGHTS, TOUCH_MIN_HEIGHT } from "./control-scale";
import {
  type CssDeclaration,
  declarationText,
  ESCAPE,
  parseCss,
  unescapeCss,
  unprefixed,
  varNames,
} from "./css";
import type { SourceFile } from "./source";
import {
  collectStripe,
  colouredLeft,
  drawsStripe,
  noStripes,
  type StripeParts,
  stylesheetStripes,
  wideLeft,
} from "./stripes";
import { type Hidden, type StyleWrite, styleWrites } from "./style-writes";
import {
  DURATION,
  LAYER,
  namesOne,
  setsThemeOnly,
  unnamedDuration,
  unnamedLayer,
} from "./theme-tokens";
import { bare, calleeName, isWrapper, literalText, openingOf, parseScript } from "./typescript";

export interface DesignViolation {
  file: string;
  line: number;
  text: string;
  rule: string;
}

export const RULES = {
  raw: "raw colour: use a theme token",
  outside: "colour outside the theme's tokens",
  focus: "focus is drawn in the focus token alone (`outline-focus`), at full strength",
  textOpacity: "text at reduced opacity loses its contrast; use a text token",
  radius:
    "radius outside the theme: 0, a corner token of the theme (`--radius`, a step of it or a role that names one), or `rounded-full` for a circle",
  round: "only a dot or an avatar is round: `rounded-full` goes with a numeric `size-N`",
  motion: "motion only under `motion-safe:`, inside `prefers-reduced-motion: no-preference`",
  scale: "nothing scales, on a press or otherwise: motion is an opacity fade",
  fade: "a transition moves opacity alone: a row's hover and highlight change at once",
  layer:
    "a layer names its theme token (`z-raised`, `z-overlay`, or `var()` of the theme's `--layer-*` in a stylesheet), never a number",
  duration:
    "a fade's length names its theme token (`duration-popup`, `duration-modal`, or `var()` of the theme's `--duration-*` in a stylesheet), never a number or the `transition` shorthand",
  themeOnly:
    "a layer, a fade's length (`--default-transition-duration` too), the disabled opacity and every theme key in the namespaces their classes resolve through (`--z-index-*`, `--transition-duration-*`, `--opacity-disabled`) are declared in the theme alone (`packages/ui/src/styles/theme.css`), and no reset clears one (`--z-*: initial`, or `--z-index-overlay-*` inside a namespace)",
  cursor:
    "a control keeps the default cursor: only a link that leaves the app shows the pointer, which the browser gives it",
  apply: "`@apply` hides classes from the compile check; put the classes in the markup",
  styleProp: "a style prop must be an object literal, so the rule can read it",
  styleText: "a style written as text hides its properties from the rule; use classes",
  styleName:
    "a style property named by an expression hides it from the rule; name it with a string",
  style: "set in a style, out of the compile check's sight; use classes",
  styleTag: "an inline stylesheet is out of the compile check's sight; use a stylesheet under src/",
  height: "control height outside the scale",
  rowHeight:
    "a part of a list row takes no height class but the row tokens: `h-list-row-1` or `h-list-row-2` (a glyph or an avatar keeps its `size-N`)",
  type: "type comes from `Heading` and `textVariants`: no raw size, weight, leading, tracking, uppercase or lowercase class",
  wrap: "the recipes set the wrap and the root the smoothing: no `text-wrap*` property or font smoothing in a class, a style or a stylesheet; set the wrap mode with `whitespace-*` or `truncate`",
  network:
    "the network is the data layer's: only `src/data` and the seam call `fetch` or open a `WebSocket` or an `EventSource`",
  storage: "only `src/stores` and `src/browser/storage.ts` read or write the browser's storage",
  unload: "only `src/browser` sets the unload prompt",
  dialog: "no native dialog: ask the reader with an `AlertDialog`",
  session: "only `src/data/session.ts` reads the signed-in person",
  globalAlias:
    "name the browser's globals through `window`, `self` or `globalThis`, so the door rules see them",
  stripe: "no coloured left border: a left edge takes the neutral border colour (rule SU2)",
  edge: "a left edge is one border wide: no `border-l-2`, `border-l-4` or `border-l-[3px]` (rule SU2)",
  effect:
    "a component starts no timer and adds no listener, observer or subscription in a bare effect: call a named hook that cleans up (react-quality rule 8)",
  heading:
    "a heading's rank comes from `SurfaceTitle`, `Heading` and `HeadingSection`: no `h1` to `h6` element (rule TY12)",
  textLeaf:
    "a `Text` is one run of text: lay out parts in an element that passes `textVariants(...)` to its `className` (rule TY13)",
  breakAll:
    "no `break-all`: bound a string with `truncate` or `line-clamp-*`, and wrap a long word with `wrap-anywhere` (rule TY15)",
  spacing:
    "spacing is a step of the spacing scale: no arbitrary margin, padding, gap or space (rule TY2)",
  format:
    "only `packages/ui/src/lib/format.ts` calls `Intl` or a locale or date-to-text method such as `toLocaleString` (rule VA1)",
  clipboard: "only `src/browser` writes the clipboard, through one helper (rule VA5)",
  keys: "a key press is the commands' (`src/commands`): no `onKeyDown` handler or `keydown` listener elsewhere, nor in a block of `packages/ui`",
  nativeControl:
    "no `<button>` or `<select>` in the app, except as the element that a `render` prop draws: use `Button` or `Select` of `packages/ui` (rule CP3)",
} as const;

// ---- Declarations, from the compiled classes and from the app's own stylesheets ----

/** The theme's custom properties: the colours and shadows, and the corners a rule may name or
 *  compile to. */
export interface ThemeTokens {
  colours: ReadonlySet<string>;
  /** Each corner token's name. */
  radii: ReadonlySet<string>;
  /** Each corner token's value: the theme's `rounded-*` classes compile to these. */
  radiusValues: ReadonlySet<string>;
  /** Each layer token's name (`--layer-*`) and each fade length's (`--duration-*`). */
  layers: ReadonlySet<string>;
  durations: ReadonlySet<string>;
}

/** The colours of the theme and of the app's own stylesheets, and the theme's corners. The UI
 *  package's own test holds each of the theme's corner tokens to a step of `--radius`, so this
 *  check takes them as they are; a corner, a layer or a fade's length the app declares is none. */
export function themeTokens(theme: string, ...own: string[]): ThemeTokens {
  const colours = new Set<string>();
  const radii = new Set<string>();
  const radiusValues = new Set<string>();
  const layers = new Set<string>();
  const durations = new Set<string>();
  for (const css of [theme, ...own]) {
    for (const { property, value, context } of parseCss(css).declarations) {
      if (property.startsWith(LAYER) || property.startsWith(DURATION)) {
        if (css === theme) (property.startsWith(LAYER) ? layers : durations).add(property);
      } else if (/^--radius(-|$)/.test(property)) {
        if (css === theme) {
          radii.add(property);
          radiusValues.add(property === "--radius" ? "var(--radius)" : value);
        }
      } else if (
        property.startsWith("--") &&
        // A shadow token lives in `@theme` and holds its colour, so a shadow may name it.
        (context.at(-1)?.startsWith(":root") || property.startsWith("--shadow-"))
      )
        colours.add(property);
    }
  }
  return { colours, radii, radiusValues, layers, durations };
}

const NAMED_COLOURS = new Set(
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext`.split(
    " "
  )
);
/** Properties whose values are names, where a word like `red` is not a colour. */
const NAME_VALUES = new Set([
  "font-family",
  "font",
  "content",
  "quotes",
  "animation-name",
  "grid-template-areas",
  "grid-area",
  "transition-property",
  "will-change",
  "counter-reset",
  "counter-increment",
  "list-style-type",
]);
const SKIPPED = /^@(keyframes|property)\b/;
const MOTION_GUARD = /^@media.*prefers-reduced-motion:\s*no-preference/;
const COLOUR_PROPERTY =
  /(^|-)colou?r$|^(fill|stroke|background|background-image|outline|border|border-(top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end|start|end|before|after)|border-image(-source)?|(column-|row-)?rule|text-decoration|text-stroke|color-scheme|filter|backdrop-filter)$|(^|-)text-emphasis$|shadow|gradient/;
const FOCUS_PROPERTY = new Set([
  "outline-color",
  "--tw-outline-color",
  "--tw-ring-color",
  "--tw-ring-offset-color",
  "--tw-inset-ring-color",
]);
const TEXT_PROPERTY = new Set(["color", "text-fill-color"]);
const BORDER_COLOUR = /^border(-(top|right|bottom|left|inline|block)(-(start|end))?)?-color$/;
const FOCUSED = /:focus(-visible)?(?![-\w])/;
/** The states the 1 px inset edge marks: a highlighted item, an open submenu, an active tab and a
 *  pressed toggle. */
const EDGE_STATE = /\[data-(highlighted|popup-open|active|pressed)\]/;
const RADIUS_PROPERTY = /radius$/;

/** Whether a colour breaks the focus rule: a focus colour other than `--focus`, save the inset
 *  edge of a marked state; an outline shorthand with another colour; or a class's border colour
 *  under focus. `where` is the declaration's selectors and at-rules, outside any parentheses. */
function focusBreaks(
  property: string,
  value: string,
  names: readonly string[],
  where: string,
  fromClass: boolean
): boolean {
  const focused = FOCUSED.test(where);
  if (FOCUS_PROPERTY.has(property) && value !== "var(--focus)") {
    return property !== "--tw-inset-ring-color" || focused || !EDGE_STATE.test(where);
  }
  if (property === "outline") {
    return (
      value.includes("color-mix(") ||
      names.some((name) => name !== "--focus" && !name.startsWith("--tw-"))
    );
  }
  return fromClass && focused && BORDER_COLOUR.test(property);
}
const MOTION_PROPERTY = /^(transition|animation)(-|$)|^(transform|translate|scale|rotate)$/;
const HEIGHT_PROPERTY =
  /^(min-|max-)?(height|block-size|logical-height|size)$|^(zoom|aspect-ratio)$|^contain-intrinsic-(height|block-size|size)$/;
/** `value` with every parenthesised group taken out, nested ones too. */
function outsideParentheses(value: string): string {
  let rest = value;
  while (/\([^()]*\)/.test(rest)) rest = rest.replace(/\([^()]*\)/g, "");
  return rest;
}

/** A transition of opacity alone, or none: `transition-property`, or each item of the shorthand. */
const fades = (property: string, value: string) =>
  property === "transition-property"
    ? /^(opacity|none)$/.test(value)
    : property !== "transition" ||
      outsideParentheses(value)
        .split(",")
        .every((item) => /^(opacity|none)\b/.test(item.trim()));
/** What a class may not set: type comes from `Heading` and `textVariants`. */
const TYPE_PROPERTY = new Set(["font-size", "font-weight", "line-height", "letter-spacing"]);
const typeSet = (property: string, value: string) =>
  TYPE_PROPERTY.has(property) ||
  (property === "text-transform" && /^(uppercase|lowercase)$/.test(value));
/** What nothing may set, prefixed or not: the recipes set the wrap, the root the smoothing. */
const WRAP_OR_SMOOTHING =
  /^(-?(webkit|moz-?osx)-?)?(text-?wrap(-?(mode|style))?|font-?smooth(ing)?)$/i;
/** A transition that names a scale, alone or inside a transform. */
const SCALES = /(^|[\s,])(scale|transform)([\s,]|$)/;

function rawColour(property: string, value: string): boolean {
  const code = value.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""').replace(/#0{4}(0{4})?\b/g, "");
  if (/#[0-9a-f]{3,8}\b/i.test(code)) return true;
  if (
    /(?<![\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|light-dark|device-cmyk)\(/i.test(code)
  ) {
    return true;
  }
  if (NAME_VALUES.has(property)) return false;
  return [...code.matchAll(/(?<![\w-])([a-z]+)(?![\w(-])/gi)].some((match) =>
    NAMED_COLOURS.has((match[1] as string).toLowerCase())
  );
}

function radiusAllowed(
  value: string,
  { radii, radiusValues }: ThemeTokens,
  circle: boolean
): boolean {
  if (value === "0" || value === "0px") return true;
  if (value === "calc(infinity * 1px)") return circle;
  // The theme's corners compile inline, to the value of their token.
  if (radiusValues.has(value)) return true;
  // Or it names one corner token.
  return namesOne(value, radii);
}

/** Whether the rules skip a declaration: in `@keyframes`, `@property` or, of compiled CSS,
 *  Tailwind's own `@layer properties` block, not a class under `[@layer_properties]:`. */
function skipped(
  { property, context }: Pick<CssDeclaration, "property" | "context">,
  fromClass: boolean
): boolean {
  return (
    context.some((prelude) => SKIPPED.test(prelude)) ||
    (fromClass &&
      context[0] === "@layer properties" &&
      context.at(-1) === "*, ::before, ::after, ::backdrop" &&
      property.startsWith("--tw-"))
  );
}

/**
 * What a CSS property sets that the rules govern, or undefined. A style's value is not read, so
 * without `value` a `content` is an image and a `scroll-behavior` motion whatever they hold; with
 * it, a `content` is an image only when it paints, and a scroll is motion only when smooth.
 */
function propertyKind(property: string, value?: string): string | undefined {
  if (/^list-style(-image)?$/.test(property)) return "an image";
  if (property === "content") {
    return value === undefined || /gradient\(|image\(|url\(/.test(value) ? "an image" : undefined;
  }
  if (COLOUR_PROPERTY.test(property)) return "a colour";
  if (RADIUS_PROPERTY.test(property)) return "a radius";
  if (HEIGHT_PROPERTY.test(property)) return "a height";
  // Before motion, which matches `scale` too.
  if (property === "scale") return "a scale";
  if (MOTION_PROPERTY.test(property)) return "motion";
  if (property === "scroll-behavior") {
    return value === undefined || /^smooth\b/i.test(value) ? "motion" : undefined;
  }
  if (property === "cursor") return "a cursor";
  if (property === "all") return "every property";
  return undefined;
}

/**
 * The rules one declaration breaks. `circle` is set for the CSS of `rounded-full` alone, whose
 * size the script rule checks; no other class or stylesheet sets an infinite radius. `fromClass`
 * is set for compiled CSS: a class may not set type, and `skipped` reads it.
 */
export function declarationProblems(
  declaration: Pick<CssDeclaration, "property" | "value" | "context">,
  tokens: ThemeTokens,
  { circle = false, fromClass = false }: { circle?: boolean; fromClass?: boolean } = {}
): string[] {
  const { value, context } = declaration;
  const property = unprefixed(declaration.property);
  // A skipped block declares a theme token no more freely than any other.
  const themeOnly = setsThemeOnly(declaration.property, context);
  const problems: string[] = themeOnly ? [RULES.themeOnly] : [];
  if (skipped(declaration, fromClass)) return problems;
  const kind = propertyKind(property, value);
  // An image is held to the colour checks, its value read as a background image's. Any other
  // value is read by the property as written, so the name-valued skip covers only unprefixed names.
  if (rawColour(kind === "an image" ? "background-image" : declaration.property, value)) {
    problems.push(RULES.raw);
  }
  if (colouredLeft(property, value)) problems.push(RULES.stripe);
  if (kind === "a colour" || kind === "an image") {
    const names = varNames(value);
    if (names.some((name) => !name.startsWith("--tw-") && !tokens.colours.has(name))) {
      problems.push(RULES.outside);
    }
    // A state inside `:not()`, `:is()` or `:where()` is not the element's own: `group-data-active:`.
    if (focusBreaks(property, value, names, outsideParentheses(context.join(" ")), fromClass)) {
      problems.push(RULES.focus);
    }
    if (
      TEXT_PROPERTY.has(property) &&
      value.includes("color-mix(") &&
      /\btransparent\b/.test(value)
    ) {
      problems.push(RULES.textOpacity);
    }
  }
  // On the name, not the kind: `--shadow-radius` is a colour's kind and still a radius.
  if (RADIUS_PROPERTY.test(property) && !radiusAllowed(value, tokens, circle)) {
    problems.push(RULES.radius);
  }
  const moves = kind === "motion" || MOTION_PROPERTY.test(property);
  if (moves && !context.some((prelude) => MOTION_GUARD.test(prelude))) {
    problems.push(RULES.motion);
  }
  if (kind === "a scale" || (/^transition(-property)?$/.test(property) && SCALES.test(value))) {
    problems.push(RULES.scale);
  }
  if (!fades(property, value)) problems.push(RULES.fade);
  if (property === "cursor" && /\bpointer\b/.test(value)) problems.push(RULES.cursor);
  if (property === "word-break" && value === "break-all") problems.push(RULES.breakAll);
  if (unnamedLayer(property, value, tokens.layers)) problems.push(RULES.layer);
  if (unnamedDuration(property, value, tokens.durations)) problems.push(RULES.duration);
  if (fromClass && typeSet(property, value)) problems.push(RULES.type);
  // As written: `-moz-osx-` is a prefix `unprefixed` cuts only in part.
  if (WRAP_OR_SMOOTHING.test(declaration.property)) problems.push(RULES.wrap);
  return problems;
}

type Compiled = (classes: readonly string[]) => Promise<CssDeclaration[]>;

/** The declarations classes compile to with `stylesheet`, as the build does. The stylesheet comes
 *  in as a reference, so a class compiles to its value in the build; a plain `@theme` key's
 *  `var()` carries that value as a fallback, as a reference emits no theme. */
function compilerOf(stylesheet: string): Compiled {
  const input = `@import ${JSON.stringify(stylesheet)} reference;\n@tailwind utilities;`;
  return async (classes) => {
    const compiler = await compile(input, { base: dirname(stylesheet), onDependency: () => {} });
    // Only the asked classes' own: the theme's `@source inline` safelists classes of its own.
    const asked = new Map(classes.map((name) => [name, true]));
    return parseCss(compiler.build([...classes])).declarations.filter(
      (declaration) => sourceClass(declaration.context, asked) !== undefined
    );
  };
}

const CLASS_NAME = new RegExp(String.raw`\.((?:${ESCAPE}|[\w-])+)`, "g");

/** The class a compiled declaration came from: of the scanned classes the innermost selector that
 *  names one names, the longest. A variant's class holds the class its variant names, so
 *  `.group .\[\.group_\&\]\:\!border-l-0` is `[.group_&]:!border-l-0`'s, not `group`'s. */
function sourceClass(
  context: readonly string[],
  classes: ReadonlyMap<string, unknown>
): string | undefined {
  for (const prelude of [...context].reverse()) {
    const [longest] = [...prelude.matchAll(CLASS_NAME)]
      .map((match) => unescapeCss(match[1] as string))
      .filter((name) => classes.has(name))
      .sort((a, b) => b.length - a.length);
    if (longest !== undefined) return longest;
  }
  return undefined;
}

type Where = { file: string; line: number };

/** The line of an index into `text` (Oxide gives string indexes, not bytes), read from an index
 *  of where each line starts. */
function lineIndex(text: string): (position: number) => number {
  const starts = [0];
  for (let at = text.indexOf("\n"); at !== -1; at = text.indexOf("\n", at + 1)) starts.push(at + 1);
  return (position) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if ((starts[middle] as number) <= position) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
}

/** Compiles every class the files hold, with Tailwind and the theme, and checks the CSS.
 *  Gives the stripe parts too, which the script rule reads. */
async function classViolations(
  files: readonly SourceFile[],
  tokens: ThemeTokens,
  compiledDeclarations: Compiled
): Promise<{ violations: DesignViolation[]; stripes: StripeParts }> {
  const stripes = noStripes();
  const scanner = new Scanner({ sources: [] });
  const classes = new Map<string, Where[]>();
  for (const file of files) {
    const lineOf = lineIndex(file.text);
    const scanned = scanner.getCandidatesWithPositions({
      content: file.text,
      extension: extname(file.path).slice(1),
    });
    for (const { candidate, position } of scanned) {
      const where = classes.get(candidate) ?? [];
      if (where.length === 0) classes.set(candidate, where);
      where.push({ file: file.path, line: lineOf(position) });
    }
  }
  const violations: DesignViolation[] = [];
  for (const declaration of await compiledDeclarations([...classes.keys()])) {
    const name = sourceClass(declaration.context, classes);
    const circle = name !== undefined && utilityOf(name) === "rounded-full";
    const problems = declarationProblems(declaration, tokens, { circle, fromClass: true });
    // What a class sets on its children, as `divide-x` does, is not the element's own edge. A
    // media query's `>` (`md:` is `@media (width >= 48rem)`), an escaped one in a class name and
    // one inside `:has()` name no child.
    const onChildren = declaration.context.some(
      (prelude) =>
        !prelude.startsWith("@") &&
        prelude
          .replace(/\\./g, "")
          .replace(/:has\([^)]*\)/g, "")
          .includes(">")
    );
    if (name !== undefined && !onChildren) collectStripe(stripes, name, declaration);
    if (!onChildren && wideLeft(unprefixed(declaration.property), declaration.value)) {
      problems.push(RULES.edge);
    }
    if (problems.length === 0) continue;
    const where =
      name === undefined ? [{ file: "(compiled CSS)", line: 0 }] : (classes.get(name) ?? []);
    for (const { file, line } of where) {
      for (const rule of problems) {
        violations.push({
          file,
          line,
          text: name ?? declarationText(declaration),
          rule,
        });
      }
    }
  }
  return { violations, stripes };
}

function stylesheetViolations(file: SourceFile, tokens: ThemeTokens): DesignViolation[] {
  const parsed = parseCss(file.text);
  const violations: DesignViolation[] = stylesheetStripes(parsed.declarations).map(
    (declaration) => ({
      file: file.path,
      line: declaration.line,
      text: declarationText(declaration),
      rule: RULES.stripe,
    })
  );
  for (const declaration of parsed.declarations) {
    for (const rule of declarationProblems(declaration, tokens)) {
      violations.push({
        file: file.path,
        line: declaration.line,
        text: declarationText(declaration),
        rule,
      });
    }
  }
  for (const statement of parsed.statements.filter((entry) => entry.name === "apply")) {
    violations.push({
      file: file.path,
      line: statement.line,
      text: `@apply ${statement.prelude}`,
      rule: RULES.apply,
    });
  }
  return violations;
}

// ---- Scripts: style props and objects, inline stylesheets, control heights, upstream's theme ----

const STYLE_COLOUR_KEYS = new Set([
  "background",
  "backgroundImage",
  "fill",
  "stroke",
  "outline",
  "border",
  "borderTop",
  "borderRight",
  "borderBottom",
  "borderLeft",
  "borderBlock",
  "borderInline",
  "boxShadow",
  "textShadow",
  "filter",
]);

/** What a style key sets that the rules govern, or undefined, read by its camelised name in any
 *  case. */
function styleKeyKind(key: string): string | undefined {
  if (key.startsWith("--")) return "a custom property, which can override a theme token";
  const camel = key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  if (/colou?r$/i.test(camel) || STYLE_COLOUR_KEYS.has(camel)) return "a colour";
  if (/radius$/i.test(camel)) return "a radius";
  if (/^(min|max)?(height|blockSize)$/i.test(camel)) return "a height";
  if (/^(animation|transition)/i.test(camel)) return "motion";
  if (camel === "scale") return "a scale";
  if (camel === "zIndex") return "a layer";
  if (camel === "cursor") return "a cursor";
  return undefined;
}

/**
 * The rule a style key or name breaks that sets these CSS properties: the kind the browser's
 * reading gives, else `styleKeyKind`'s, which refuses keys no browser reads (`BACKGROUNDCOLOR`,
 * `minheight`); a custom property keeps its own kind; else the wrap test on the key as written.
 */
function styleRule(key: string, sets: readonly string[]): string | undefined {
  const browser = key.startsWith("--") ? [] : sets;
  const what =
    browser.map((property) => propertyKind(unprefixed(property))).find((kind) => kind) ??
    styleKeyKind(key);
  if (what !== undefined) return `${what} ${RULES.style}`;
  return WRAP_OR_SMOOTHING.test(key) ? RULES.wrap : undefined;
}

const NATIVE_CONTROL = new Set(["button", "input", "select", "textarea"]);
const UI_CONTROL = new Set([
  "Button",
  "Input",
  "Textarea",
  "SelectTrigger",
  "Toggle",
  "ToggleGroupItem",
  "ComboboxInput",
  "InputGroup",
]);

const HEIGHT = /^(min-h|h|size)-(.+)$/;
const inScale = (kind: string, value: string) =>
  (kind !== "min-h" && CONTROL_HEIGHTS.includes(Number(value))) ||
  (kind === "min-h" && Number(value) === TOUCH_MIN_HEIGHT);

// A list row's parts: the package's row files, and what a `ListRow` or a `GroupHeader` holds.
const ROW_TAGS = new Set(["ListRow", "GroupHeader"]);
const ROW_HEIGHT = /^(min-h|max-h|h)-(.+)$/;
const ROW_TOKENS = new Set(["list-row-1", "list-row-2"]);
/** A margin, a padding, a gap or a space with an arbitrary value (`mt-[13px]`). A theme length
 *  names its variable (`my-(--panel-inset)`), and a safe-area inset is `env()`. */
const ARBITRARY_SPACING = /^-?(?:[mp][trblxyse]?|gap(?:-[xy])?|space-[xy])-\[(?!env\()/;
/** The display classes that lay out parts, which a `Text` never takes. */
const LAYOUT_DISPLAY = new Set(["flex", "inline-flex", "grid", "inline-grid"]);

/** The attribute of a JSX element under `name`, if the element writes it. */
function attributeOf(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  name: string
): ts.JsxAttribute | undefined {
  return node.attributes.properties.find(
    (attribute): attribute is ts.JsxAttribute =>
      ts.isJsxAttribute(attribute) && attribute.name.getText() === name
  );
}

/** Whether a tag is the element a `render` prop draws (`render={<button />}`): the part styles it. */
function renderTarget(node: ts.JsxOpeningElement | ts.JsxSelfClosingElement): boolean {
  const holder = (ts.isJsxOpeningElement(node) ? node.parent : node).parent;
  return (
    ts.isJsxExpression(holder) &&
    ts.isJsxAttribute(holder.parent) &&
    holder.parent.name.getText() === "render"
  );
}
const isRowElement = (node: ts.Node) => ROW_TAGS.has(openingOf(node)?.tagName.getText() ?? "");

type Refuse = (node: ts.Node, text: string, rule: string) => void;

/** Adds a violation of `rule` at `node`'s line of `source` to `violations`. */
function refuserOf(file: SourceFile, source: ts.SourceFile, violations: DesignViolation[]): Refuse {
  return (node, text, rule) =>
    violations.push({
      file: file.path,
      line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
      text,
      rule,
    });
}

/** The rule a style write breaks that hides what it sets. */
const HIDDEN: Record<Hidden, string> = {
  text: RULES.styleText,
  name: RULES.styleName,
  object: RULES.styleProp,
};

function scriptViolations(
  file: SourceFile,
  source: ts.SourceFile,
  stripes: StripeParts,
  { slotEdges = false, rows }: DesignContext
): DesignViolation[] {
  const violations: DesignViolation[] = [];
  const refuse = refuserOf(file, source, violations);
  const write: StyleWrite = (node, text, sets) => {
    const rule = typeof sets === "string" ? HIDDEN[sets] : styleRule(text, sets);
    if (rule !== undefined) refuse(node, text, rule);
  };

  // Only a file that names a left-width class can draw a stripe.
  const mayStripe = [...stripes.leftWidths].some((name) => file.text.includes(name));
  let checker: ts.TypeChecker | undefined;
  // Inside a class expression, the expression is judged whole; outside, each literal is.
  let inClass = false;
  let inRow = rows?.test(file.path) === true;
  const visit = (node: ts.Node) => {
    const opens = mayStripe && !inClass && isClassExpression(node);
    const row = !inRow && isRowElement(node);
    if (row) inRow = true;
    if (opens) {
      checker ??= checkerOf(source);
      if (drawsStripe(expressionWords(node, checker), stripes, !slotEdges)) {
        refuse(node, node.getText(), RULES.stripe);
      }
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      const utilities = node.text.split(/\s+/).map(utilityOf);
      if (
        utilities.includes("rounded-full") &&
        !utilities.some((utility) => /^size-\d+(\.\d+)?$/.test(utility))
      ) {
        refuse(node, node.text, RULES.round);
      }
      if (mayStripe && !inClass && drawsStripe(allSure(node.text.split(/\s+/)), stripes, false)) {
        refuse(node, node.text, RULES.stripe);
      }
      for (const utility of utilities) {
        const height = inRow ? ROW_HEIGHT.exec(utility)?.[2] : undefined;
        if (height !== undefined && !ROW_TOKENS.has(height)) refuse(node, utility, RULES.rowHeight);
        if (ARBITRARY_SPACING.test(utility)) refuse(node, utility, RULES.spacing);
      }
    }
    styleWrites(node, write);
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      if (tag === "style") refuse(node, "<style>", RULES.styleTag);
      if (/^h[1-6]$/.test(tag)) refuse(node, `<${tag}>`, RULES.heading);
      if ((tag === "button" || tag === "select") && !renderTarget(node)) {
        refuse(node, `<${tag}>`, RULES.nativeControl);
      }
      const className = attributeOf(node, "className");
      if (tag === "Text" && className?.initializer !== undefined) {
        for (const { word, at } of classWords(className.initializer)) {
          if (LAYOUT_DISPLAY.has(utilityOf(word))) refuse(at, word, RULES.textLeaf);
        }
      }
      if (
        className?.initializer !== undefined &&
        (NATIVE_CONTROL.has(tag) || UI_CONTROL.has(tag))
      ) {
        const words = classWords(className.initializer);
        const type = attributeOf(node, "type");
        const check =
          type?.initializer !== undefined &&
          ts.isStringLiteral(type.initializer) &&
          /^(checkbox|radio)$/.test(type.initializer.text);
        for (const { word, at } of words) {
          const match = HEIGHT.exec(utilityOf(word));
          if (match === null) continue;
          const [, kind = "", value = ""] = match;
          // A UI component's height is its `size` prop's, never a class.
          const ok =
            !UI_CONTROL.has(tag) &&
            (check ? kind === "size" && CHECK_SIZES.includes(Number(value)) : inScale(kind, value));
          if (!ok) refuse(at, word, RULES.height);
        }
      }
    }
    if (opens) inClass = true;
    ts.forEachChild(node, visit);
    if (opens) inClass = false;
    if (row) inRow = false;
  };
  visit(source);

  return violations;
}

// ---- The doors: the network, storage, the clipboard, the unload prompt, native dialogs, the session, formatting ----
const NETWORK = new Set(["fetch", "WebSocket", "EventSource"]);
const STORAGE = new Set(["localStorage", "sessionStorage", "indexedDB"]);
const DIALOG = new Set(["confirm", "alert", "prompt"]);
const GLOBAL_OBJECT = new Set(["window", "self", "globalThis"]);
const SESSION = new Set(["whoAmI", "whoAmIQuery"]);
/** The methods that turn a date, a time or a number into text. */
const TEXT_METHODS = [
  "toLocaleString",
  "toLocaleDateString",
  "toLocaleTimeString",
  "toDateString",
  "toTimeString",
  "toUTCString",
];
const FORMAT = new Set(["Intl", ...TEXT_METHODS]);
const CLIPBOARD = new Set(["clipboard", "execCommand"]);
/** Names refused wherever they stand, a member's name included. */
const ANYWHERE = new Set([...SESSION, "onbeforeunload", ...CLIPBOARD, ...TEXT_METHODS]);

const outside = (door: RegExp | undefined, path: string) => door?.test(path) !== true;

/**
 * The rule that a file at `path` breaks when it names `name`. A door's global is refused by its
 * name, whatever names it, so a binding of that name outside the door is refused too, and a bare
 * name is always the global.
 */
function doorRule(path: string, name: string, doors: Doors): string | undefined {
  if (NETWORK.has(name) && outside(doors.network, path)) return RULES.network;
  if (STORAGE.has(name) && outside(doors.storage, path)) return RULES.storage;
  if (DIALOG.has(name)) return RULES.dialog;
  if (SESSION.has(name) && outside(doors.session, path)) return RULES.session;
  if (name === "onbeforeunload" && outside(doors.browser, path)) return RULES.unload;
  if (CLIPBOARD.has(name) && outside(doors.browser, path)) return RULES.clipboard;
  if (FORMAT.has(name) && outside(doors.format, path)) return RULES.format;
  return undefined;
}

/** `window`, `self` or `globalThis`, or a member that is the window: `….window`, `….defaultView`. */
function isGlobalObject(node: ts.Expression): boolean {
  const inner = bare(node);
  if (ts.isIdentifier(inner)) return GLOBAL_OBJECT.has(inner.text);
  return (
    ts.isPropertyAccessExpression(inner) &&
    (GLOBAL_OBJECT.has(inner.name.text) || inner.name.text === "defaultView")
  );
}

/** An identifier that names a value, not the key a member, a type or an alias is read under. */
function namesAValue(node: ts.Identifier): boolean {
  const parent = node.parent;
  if (
    (ts.isPropertyAccessExpression(parent) ||
      ts.isPropertyAssignment(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isMethodSignature(parent) ||
      ts.isGetAccessorDeclaration(parent) ||
      ts.isSetAccessorDeclaration(parent)) &&
    parent.name === node
  ) {
    return false;
  }
  if (
    (ts.isBindingElement(parent) || ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) &&
    parent.propertyName === node
  ) {
    return false;
  }
  return !(
    ts.isJsxAttribute(parent) ||
    ts.isQualifiedName(parent) ||
    ts.isTypeReferenceNode(parent) ||
    ts.isTypeQueryNode(parent)
  );
}

/**
 * The browser's globals that only their door may use, by their name, as a member of the window
 * and as a literal key; the unload prompt; and the read of the signed-in person, which only the
 * session file names (the seam re-exports it). Forms only a type checker sees pass, such as
 * `frame.contentWindow`, `Reflect.get(window, …)` and a key held in a variable.
 */
function doorViolations(file: SourceFile, source: ts.SourceFile, doors: Doors): DesignViolation[] {
  const unload = outside(doors.browser, file.path);
  const session = outside(doors.session, file.path);
  const keys = outside(doors.keys, file.path);
  const violations: DesignViolation[] = [];
  const push = refuserOf(file, source, violations);
  const refuse = (node: ts.Node, rule: string | undefined) => {
    if (rule !== undefined) push(node, node.getText(), rule);
  };
  const visit = (node: ts.Node) => {
    // A literal key through its wrappers, as `window[('fetch')]` gives one.
    const key = ts.isElementAccessExpression(node)
      ? literalText(node.argumentExpression)
      : undefined;
    if (ts.isIdentifier(node)) {
      if (ANYWHERE.has(node.text) || namesAValue(node)) {
        refuse(node, doorRule(file.path, node.text, doors));
      }
    } else if (
      ts.isPropertyAccessExpression(node) &&
      isGlobalObject(node.expression) &&
      !ANYWHERE.has(node.name.text)
    ) {
      refuse(node, doorRule(file.path, node.name.text, doors));
    } else if (key !== undefined) {
      refuse(node, doorRule(file.path, key, doors));
    } else if (
      ((ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
        node.initializer !== undefined &&
        isGlobalObject(node.initializer)) ||
      (ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        isGlobalObject(node.right))
    ) {
      refuse(node, RULES.globalAlias);
    } else if (ts.isStringLiteralLike(node)) {
      if (unload && node.text === "beforeunload") refuse(node, RULES.unload);
      if (session && node.text === "whoami") refuse(node, RULES.session);
      if (keys && node.text === "keydown") refuse(node, RULES.keys);
    }
    if (keys && ts.isJsxAttribute(node) && /^onKeyDown(Capture)?$/.test(node.name.getText())) {
      refuse(node.name, RULES.keys);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

// ---- A component's timers and listeners ----
const EFFECT = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);
/** The calls that start a timer or add a listener, an observer or a subscription. */
const STARTS = new Set([
  "setTimeout",
  "setInterval",
  "requestAnimationFrame",
  "requestIdleCallback",
  "addEventListener",
  "addListener",
  "subscribe",
  "observe",
]);

function startsOne(node: ts.Node): boolean {
  if (ts.isCallExpression(node) && STARTS.has(calleeName(node.expression) ?? "")) return true;
  if (ts.isNewExpression(node) && /Observer$/.test(calleeName(node.expression) ?? "")) return true;
  return ts.forEachChild(node, startsOne) === true;
}

/** The innermost function around `node` is a component: its own name, or that of the variable it
 *  initialises, is capitalised, or it is written in the file's `export default` and is not a
 *  declaration whose name does not start with a capital. */
function inComponent(node: ts.Node): boolean {
  let at = node.parent;
  while (!ts.isSourceFile(at) && !ts.isFunctionLike(at)) at = at.parent;
  // Only a default export declares a function with no name.
  if (ts.isFunctionDeclaration(at)) return at.name === undefined || /^[A-Z]/.test(at.name.text);
  if (!ts.isArrowFunction(at) && !ts.isFunctionExpression(at)) return false;
  if (at.name !== undefined && /^[A-Z]/.test(at.name.text)) return true;
  // Through any call around it and any wrapper, to the variable it initialises or `export default`.
  let bound: ts.Node = at.parent;
  while (ts.isCallExpression(bound) || isWrapper(bound)) bound = bound.parent;
  if (ts.isExportAssignment(bound)) return true;
  return ts.isVariableDeclaration(bound) && /^[A-Z]/.test(bound.name.getText());
}

/** An effect in a component's own body whose callback starts a timer or adds a listener. A helper
 *  the callback calls hides what it starts; a reviewer reads those. */
function effectViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  const violations: DesignViolation[] = [];
  const refuse = refuserOf(file, source, violations);
  const visit = (node: ts.Node) => {
    const callback = ts.isCallExpression(node) ? node.arguments[0] : undefined;
    if (
      ts.isCallExpression(node) &&
      EFFECT.has(calleeName(node.expression) ?? "") &&
      callback !== undefined &&
      inComponent(node) &&
      startsOne(callback)
    ) {
      refuse(node, node.expression.getText(), RULES.effect);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

/** The files that may do what only one place may, each by a pattern of its path from the
 *  package's root. A door no pattern names is no file's: every file of the package is refused. */
interface Doors {
  /** Fetch, and open a socket or an event stream. */
  network?: RegExp;
  /** Read and write the browser's storage. */
  storage?: RegExp;
  /** Read the signed-in person. */
  session?: RegExp;
  /** Set the unload prompt, and write the clipboard. */
  browser?: RegExp;
  /** Turn a date, a time or a number into text. */
  format?: RegExp;
  /** Handle a key press. */
  keys?: RegExp;
}

/** What a package's run of the rules reads. Each stylesheet is a path. */
interface DesignContext {
  /** Where the package keeps what only one place may do. */
  doors?: Doors;
  /** A list row's files: their parts take no height but the row tokens. */
  rows?: RegExp;
  /** Whether the package's parts take a left edge's colour from `data-slot`. Where they do not,
   *  a left edge with no colour of its own takes the text's, so it is a stripe too. */
  slotEdges?: boolean;
  /** The stylesheet the classes compile against, as the build compiles them. */
  stylesheet: string;
}

/** The theme: its colours, and the only corners, layers and fade lengths a rule may name. */
const THEME = join(import.meta.dir, "../styles/theme.css");

/** The design rules of a package: its compile, and every rule its files break. */
export function designRules(context: DesignContext) {
  const compiledDeclarations = compilerOf(context.stylesheet);
  const theme = themeTokens(readFileSync(THEME, "utf8"));

  /** Every design rule the files break: classes compiled, stylesheets read, scripts parsed. */
  async function designViolations(files: readonly SourceFile[]): Promise<DesignViolation[]> {
    const stylesheets = files.filter((file) => file.path.endsWith(".css"));
    const scripts = files.filter((file) => /\.[cm]?[jt]sx?$/.test(file.path));
    const classes = await classViolations(scripts, theme, compiledDeclarations);
    const { stripes } = classes;
    const violations = [
      ...classes.violations,
      ...stylesheets.flatMap((file) => stylesheetViolations(file, theme)),
      ...scripts.flatMap((file) => {
        const source = parseScript(file.path, file.text);
        return [
          ...scriptViolations(file, source, stripes, context),
          ...doorViolations(file, source, context.doors ?? {}),
          ...effectViolations(file, source),
        ];
      }),
    ];
    const seen = new Set<string>();
    return violations.filter((violation) => {
      const key = JSON.stringify(violation);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  return { compiledDeclarations, designViolations };
}
