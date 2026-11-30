import { readFileSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import ts from "typescript";

import { CHECK_SIZES, CONTROL_HEIGHTS, TOUCH_MIN_HEIGHT } from "./control-scale";
import { type CssDeclaration, importedPath, parseCss } from "./css";
import { EXEMPT } from "./design-config";
import { filesWith, importsOf, ownFiles, resolutionCache } from "./imports";
import { openingOf } from "./map/source";
import {
  APP_STYLESHEET,
  PACKAGE_ROOT,
  type SourceFile,
  SRC_DIR,
  UI_STYLESHEET,
  UPSTREAM_WEB,
} from "./source";
import { literal, parseScript } from "./typescript";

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
  cursor:
    "a control keeps the default cursor: only a link that leaves the app shows the pointer, which the browser gives it",
  apply: "`@apply` hides classes from the compile check; put the classes in the markup",
  styleProp: "a style prop must be an object literal, so the rule can read it",
  style: "set in a style, out of the compile check's sight; use classes",
  styleTag: "an inline stylesheet is out of the compile check's sight; use a stylesheet under src/",
  height: "control height outside the scale",
  rowHeight:
    "a part of a list row takes no height class but the row tokens: `h-list-row-1` or `h-list-row-2` (a glyph or an avatar keeps its `size-N`)",
  type: "type comes from `Heading` and `textVariants`: no raw size, weight, leading, tracking or uppercase class",
  upstreamTheme: "raw colour: upstream's theme roles are Tailwind palette classes; use the tokens",
  network:
    "the network is the data layer's: only `src/data` and the seam call `fetch` or open a `WebSocket` or an `EventSource`",
  storage: "only `src/stores` and `src/browser/storage.ts` read or write the browser's storage",
  unload: "only `src/browser` sets the unload prompt",
  dialog: "no native dialog: ask the reader with an `AlertDialog`",
  session: "only `src/data/session.ts` reads the signed-in person",
  globalAlias:
    "name the browser's globals through `window`, `self` or `globalThis`, so the door rules see them",
  stripe: "no coloured left border: a left edge takes the neutral border colour (rule SU2)",
  leftWidth:
    "no wide left edge: only a column divider draws `border-l`, 1 px; a quote is muted text with `pl-4` and no line (rule SU2)",
  recordLink:
    "a link to a record's page comes from `src/parts/refs`: no `PageLink` to `routes.issue.issue`, `routes.agents.live`, `routes.project.overview`, `routes.priorities.priority`, `routes.document.document` or `routes.people.person` outside it (rule RF2)",
  pageFailure:
    "a failed read is drawn in one place: `ReadView` or `PageFailure` of `src/parts/read-view`, no `ErrorState` outside it (rule ES6)",
  recordFrame:
    "a rebuilt record frames itself: the `pageRoute` of `routes.agents.live`, `routes.priorities.priority` or `routes.document.document` takes `layout: recordLayout(…)` and no other layout (rules ES4, FR4, IV4)",
  peek: "a peek is built on `Peek` of `src/parts/record-list`: no `Pane` outside it and the Inbox's reading pane (rule IV3)",
  spacing:
    "spacing off the scale: a padding, margin, gap or space class takes 0, 0.5, 1, 1.5, 2, 3, 4, 6 or 8, or the `gutter`, `inset`, `row-pad` or `px` length; only a control of the UI package's components pads itself by 2.5 (GP1)",
  markdownLiteral:
    "the Markdown stylesheet names tokens only: a size, weight, leading, tracking, measure or space is `var(--…)` or `calc(var(--spacing) * N)` (TY9)",
  motionClass:
    "motion comes from `popupMotion`, `modalPopupMotion` and `panelMotion` of the UI package: no `transition`, `duration`, `ease`, `delay` or `animate` class in the app (MO2)",
  scrollerPadding:
    "a list's scroller adds no vertical padding: `ListView` pads each group's rows 4 px, and the first group header sits under the view header's line (GP3)",
  rowHighlight:
    "a row takes its list's highlight through `ListRow`'s `highlighted`, which fills from the highlight alone: no `data-highlighted` in the app (LR3)",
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
}

/** The colours of the theme and of the app's own stylesheets, and the theme's corners. The UI
 *  package's own test holds each of the theme's corner tokens to a step of `--radius`, so this
 *  check takes them as they are; a corner token the app declares is no corner. */
export function themeTokens(theme: string, ...own: string[]): ThemeTokens {
  const colours = new Set<string>();
  const radii = new Set<string>();
  const radiusValues = new Set<string>();
  for (const css of [theme, ...own]) {
    for (const { property, value, context } of parseCss(css).declarations) {
      if (/^--radius(-|$)/.test(property)) {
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
  return { colours, radii, radiusValues };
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
const SKIPPED = /^@(keyframes|property)\b|^@layer properties$/;
const MOTION_GUARD = /^@media.*prefers-reduced-motion:\s*no-preference/;
const COLOUR_PROPERTY =
  /(^|-)colou?r$|^(fill|stroke|background|background-image|outline|border|border-(top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end)|column-rule|text-decoration|filter|backdrop-filter)$|shadow|gradient/;
const FOCUS_PROPERTY = new Set([
  "outline-color",
  "--tw-outline-color",
  "--tw-ring-color",
  "--tw-ring-offset-color",
  "--tw-inset-ring-color",
]);
const TEXT_PROPERTY = new Set(["color", "-webkit-text-fill-color"]);
const MOTION_PROPERTY = /^(transition|animation)(-|$)|^(transform|translate|scale|rotate)$/;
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

function varNames(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1] as string);
}

/** The colours a left edge may take: the theme's neutral borders, the muted fill that a row
 *  card's edge takes, or none. */
const NEUTRAL_EDGE = new Set(["--border", "--sidebar-border", "--input", "--muted"]);
const LEFT_EDGE = /^border-(left|inline-start|inline)(-color)?$/;
const LEFT_COLOUR = /^border-(left|inline-start|inline)-color$/;
const LEFT_WIDTH = /^border-(left|inline-start|inline)-width$/;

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

function radiusAllowed(
  value: string,
  { radii, radiusValues }: ThemeTokens,
  circle: boolean
): boolean {
  if (value === "0" || value === "0px") return true;
  if (value === "calc(infinity * 1px)") return circle;
  // The theme's corners compile inline, to the value of their token.
  if (radiusValues.has(value)) return true;
  // Or it names one corner token, with no fallback and nothing around it.
  const name = /^var\(\s*(--[\w-]+)\s*\)$/.exec(value)?.[1];
  return name !== undefined && radii.has(name);
}

/**
 * The rules one declaration breaks. `circle` is set for the CSS of `rounded-full` alone, whose
 * size the script rule checks; no other class or stylesheet sets an infinite radius. `fromClass`
 * is set for a class's CSS, which may not set type; a stylesheet may.
 */
export function declarationProblems(
  declaration: Pick<CssDeclaration, "property" | "value" | "context">,
  tokens: ThemeTokens,
  { circle = false, fromClass = false }: { circle?: boolean; fromClass?: boolean } = {}
): string[] {
  const { property, value, context } = declaration;
  if (context.some((prelude) => SKIPPED.test(prelude))) return [];
  const problems: string[] = [];
  if (rawColour(property, value)) problems.push(RULES.raw);
  if (LEFT_EDGE.test(property) && colouredEdge(property, value)) problems.push(RULES.stripe);
  if (COLOUR_PROPERTY.test(property) || TEXT_PROPERTY.has(property)) {
    const names = varNames(value);
    if (names.some((name) => !name.startsWith("--tw-") && !tokens.colours.has(name))) {
      problems.push(RULES.outside);
    }
    const focusShorthand =
      property === "outline" &&
      (value.includes("color-mix(") ||
        names.some((name) => name !== "--focus" && !name.startsWith("--tw-")));
    if ((FOCUS_PROPERTY.has(property) && value !== "var(--focus)") || focusShorthand) {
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
  if (/radius$/.test(property) && !radiusAllowed(value, tokens, circle)) {
    problems.push(RULES.radius);
  }
  if (MOTION_PROPERTY.test(property) && !context.some((prelude) => MOTION_GUARD.test(prelude))) {
    problems.push(RULES.motion);
  }
  if (property === "scale" || (/^transition(-property)?$/.test(property) && SCALES.test(value))) {
    problems.push(RULES.scale);
  }
  if (!fades(property, value)) problems.push(RULES.fade);
  if (property === "cursor" && /\bpointer\b/.test(value)) problems.push(RULES.cursor);
  if (fromClass && typeSet(property, value)) problems.push(RULES.type);
  return problems;
}

/**
 * What the app's entry stylesheet loads, as references: Tailwind, upstream's theme and plugins,
 * and ours, so a class compiles here exactly as in the build, with nothing else emitted.
 */
function compilerInput(): string {
  const imports = parseCss(readFileSync(APP_STYLESHEET, "utf8"))
    .statements.filter((statement) => statement.name === "import")
    .map((statement) => resolve(SRC_DIR, importedPath(statement.prelude) ?? ""));
  return [
    ...imports.map((path) => `@import ${JSON.stringify(path)} reference;`),
    "@tailwind utilities;",
  ].join("\n");
}

function unescapeClass(name: string): string {
  return name
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16))
    )
    .replace(/\\(.)/g, "$1");
}

/** The declarations `classes` compile to, with Tailwind and the app's theme, as the build does. */
export async function compiledDeclarations(classes: readonly string[]): Promise<CssDeclaration[]> {
  const compiler = await compile(compilerInput(), { base: PACKAGE_ROOT, onDependency: () => {} });
  return parseCss(compiler.build([...classes])).declarations;
}

/** The class a compiled declaration came from: the innermost selector naming a scanned class. */
function sourceClass(
  context: readonly string[],
  classes: ReadonlyMap<string, unknown>
): string | undefined {
  for (const prelude of [...context].reverse()) {
    for (const match of prelude.matchAll(/\.((?:\\[0-9a-f]{1,6}\s?|\\.|[\w-])+)/gi)) {
      const name = unescapeClass(match[1] as string);
      if (classes.has(name)) return name;
    }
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

/** The classes that draw a left edge, those that colour every edge, those that give the left
 *  edge a neutral colour and those that give every edge one. */
interface StripeParts {
  leftWidths: Set<string>;
  edgeColours: Set<string>;
  neutralLefts: Set<string>;
  neutralEdges: Set<string>;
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
function drawsStripe(words: readonly string[], stripes: StripeParts, bare = false): boolean {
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

// GP1: the spacing scale, the three layout lengths and a hairline; a margin may also be `auto`.
// Only a control of the UI package's components pads itself by `2.5`, and only its sheet keeps
// clear of the device's safe area.
const SPACING_SCOPE = /^(src\/|\.\.\/ui\/src\/(blocks|components)\/)/;
const CONTROL_SCOPE = /^\.\.\/ui\/src\/components\//;
const SPACING_CLASS =
  /^-?(gap-x|gap-y|gap|space-x|space-y|p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me)-(.+)$/;
const SPACING_STEPS = new Set(["0", "0.5", "1", "1.5", "2", "3", "4", "6", "8", "px"]);
const LAYOUT_LENGTHS = new Set(["gutter", "inset", "row-pad"]);
const SAFE_AREA = /^\[env\(safe-area-inset-(top|right|bottom|left)\)\]$/;
// SU2: a left edge is a 1 px column divider or none, in either package.
const LEFT_WIDTH_SCOPE = /^(src\/|\.\.\/ui\/src\/)/;
const LEFT_WIDTH_CLASS = /^border-(l|s)-(?!0$)(\d+|\[.+\]|\(.+\))$/;
// MO2: the app's motion comes only from the UI package's constants.
const MOTION_SCOPE = /^src\//;
const MOTION_CLASS = /^(transition(-.+)?|duration-.+|ease-.+|delay-.+|animate-.+)$/;

/** Whether a padding, margin, gap or space class is off the scale (GP1); `control` allows a UI
 *  component's own padding of `2.5` and the safe area. */
function offScale(utility: string, control: boolean): boolean {
  const match = SPACING_CLASS.exec(utility);
  if (match === null) return false;
  const [, kind = "", value = ""] = match;
  if (SPACING_STEPS.has(value) || LAYOUT_LENGTHS.has(value)) return false;
  if (control && kind.startsWith("p") && (value === "2.5" || SAFE_AREA.test(value))) return false;
  if (kind.startsWith("m") && value === "auto") return false;
  return !(kind.startsWith("space") && value === "reverse");
}

/** The class rules that read a class's name and where it stands, not the CSS it compiles to. */
function classNameProblems(name: string, file: string): string[] {
  const utility = utilityOf(name);
  const problems: string[] = [];
  if (SPACING_SCOPE.test(file) && offScale(utility, CONTROL_SCOPE.test(file))) {
    problems.push(RULES.spacing);
  }
  if (MOTION_SCOPE.test(file) && MOTION_CLASS.test(utility)) problems.push(RULES.motionClass);
  if (LEFT_WIDTH_SCOPE.test(file) && LEFT_WIDTH_CLASS.test(utility)) problems.push(RULES.leftWidth);
  return problems;
}

/** Compiles every class the files hold, with Tailwind and the app's theme, and checks the CSS.
 *  Gives the stripe parts too, which the script rule reads. */
async function classViolations(
  files: readonly SourceFile[],
  tokens: ThemeTokens
): Promise<{ violations: DesignViolation[]; stripes: StripeParts }> {
  const stripes: StripeParts = {
    leftWidths: new Set(),
    edgeColours: new Set(),
    neutralLefts: new Set(),
    neutralEdges: new Set(),
  };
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
    const { property, value, context } = declaration;
    // What a class sets on its children, as `divide-x` does, is not the element's own edge. A
    // media query's `>` (`md:` is `@media (width >= 48rem)`), an escaped one in a class name and
    // one inside `:has()` name no child.
    const onChildren = context.some(
      (prelude) =>
        !prelude.startsWith("@") &&
        prelude
          .replace(/\\./g, "")
          .replace(/:has\([^)]*\)/g, "")
          .includes(">")
    );
    if (name !== undefined && !onChildren) {
      if (LEFT_WIDTH.test(property) && !/^0(px)?$/.test(value)) stripes.leftWidths.add(name);
      if (property === "border-color") {
        (colouredEdge(property, value) ? stripes.edgeColours : stripes.neutralEdges).add(name);
      }
      if (LEFT_COLOUR.test(property) && !colouredEdge(property, value)) {
        stripes.neutralLefts.add(name);
      }
    }
    if (name !== undefined) {
      for (const { file, line } of classes.get(name) ?? []) {
        for (const rule of classNameProblems(name, file)) {
          violations.push({ file, line, text: name, rule });
        }
      }
    }
    if (problems.length === 0) continue;
    const where =
      name === undefined ? [{ file: "(compiled CSS)", line: 0 }] : (classes.get(name) ?? []);
    for (const { file, line } of where) {
      for (const rule of problems) {
        violations.push({
          file,
          line,
          text: name ?? `${declaration.property}: ${declaration.value}`,
          rule,
        });
      }
    }
  }
  return { violations, stripes };
}

/** The declarations of each rule of a stylesheet that give a left edge a width and every edge a
 *  colour, with no neutral left colour: the stripe `border-left-width: 4px; border-color: …`
 *  draws. */
function stylesheetStripes(declarations: readonly CssDeclaration[]): CssDeclaration[] {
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

/** The Markdown stylesheet, which names tokens only (TY9). */
const MARKDOWN_STYLESHEET = "src/markdown.css";

/** The properties of type, measure and space, whose values the Markdown stylesheet takes from the
 *  theme. */
const MARKDOWN_TOKEN_PROPERTY =
  /^(font-size|line-height|font-weight|letter-spacing|max-width|width|text-underline-offset|scroll-margin(-[a-z]+)?|margin(-[a-z]+)?|padding(-[a-z]+)?)$/;

/** Whether a value is made of tokens: what is left once the tokens and the bare zeros go has no
 *  number in it. */
function tokensOnly(value: string): boolean {
  const left = value
    .replace(/calc\(var\(--spacing\) \* [\d.]+\)/g, "")
    .replace(/var\(--[\w-]+(, *var\(--[\w-]+\))?\)/g, "")
    .replace(/(^|\s)0(?=\s|$)/g, "$1")
    .replace(/\b100%/g, "");
  return !/\d/.test(left);
}

/** A left edge's longhand or shorthand in a stylesheet. */
const LEFT_SIDE = /^border-(left|inline-start)(-width)?$/;

/** Whether one width of a border value is wider than a 1 px divider: `medium`, `thick`, or a
 *  length over 1 px (a `rem` or an `em` at 16 px). */
function wideWidth(token: string): boolean {
  if (token === "medium" || token === "thick") return true;
  const match = /^(\d*\.?\d+)(px|rem|em)$/.exec(token);
  if (match === null) return false;
  const size = Number(match[1]) * (match[2] === "px" ? 1 : 16);
  return size > 1;
}

/** Whether a declaration draws a left edge wider than 1 px (SU2): a left side's shorthand or
 *  width, or the left side of `border-width`. */
function wideLeftEdge(property: string, value: string): boolean {
  const sides = value.trim().split(/\s+/);
  if (property === "border-width") {
    const left = sides.at(sides.length === 1 ? 0 : sides.length === 4 ? 3 : 1);
    return left !== undefined && wideWidth(left);
  }
  return LEFT_SIDE.test(property) && sides.some(wideWidth);
}

/** A left edge's colour class (`border-l-primary`, `border-s-(--x)`), as against its width. */
const LEFT_COLOUR_CLASS = /^border-(l|s)-(?!\d|\[\d|\(\d|px$)(.+)$/;
/** An every-edge colour class. */
const EDGE_COLOUR_CLASS =
  /^border-(?!(?:l|r|s|e|t|b|x|y)(?:-|$)|\d|\[\d|\(\d|px$|solid$|dashed$|dotted$|double$|none$|hidden$|collapse$|separate$|spacing)(.+)$/;
/** The neutral edge colours a class names. */
const NEUTRAL_EDGE_CLASS = new Set(["border", "sidebar-border", "input", "muted", "transparent"]);

/**
 * The SU2 rules an `@apply` of a stylesheet breaks, read from its class names as a script's are:
 * a left edge wider than 1 px, and a left edge in a colour other than a neutral border's.
 */
function appliedEdgeProblems(file: string, prelude: string): string[] {
  const utilities = prelude
    .split(/\s+/)
    .filter((word) => word !== "" && word !== "!important")
    .map(utilityOf);
  const problems = utilities.flatMap((utility) =>
    classNameProblems(utility, file).filter((rule) => rule === RULES.leftWidth)
  );
  const leftColours = utilities.flatMap((utility) => {
    const colour = LEFT_COLOUR_CLASS.exec(utility)?.[2];
    return colour === undefined ? [] : [colour];
  });
  const hasLeft = utilities.some((utility) => /^border-(l|s)($|-)/.test(utility));
  const edgeColours = utilities.flatMap((utility) => {
    const colour = EDGE_COLOUR_CLASS.exec(utility)?.[1];
    return colour === undefined ? [] : [colour];
  });
  const coloured =
    leftColours.some((colour) => !NEUTRAL_EDGE_CLASS.has(colour)) ||
    (hasLeft &&
      leftColours.length === 0 &&
      edgeColours.some((colour) => !NEUTRAL_EDGE_CLASS.has(colour)));
  return coloured ? [...problems, RULES.stripe] : problems;
}

function stylesheetViolations(file: SourceFile, tokens: ThemeTokens): DesignViolation[] {
  const parsed = parseCss(file.text);
  const violations: DesignViolation[] = stylesheetStripes(parsed.declarations).map(
    ({ property, value, line }) => ({
      file: file.path,
      line,
      text: `${property}: ${value}`,
      rule: RULES.stripe,
    })
  );
  for (const declaration of parsed.declarations) {
    for (const rule of declarationProblems(declaration, tokens)) {
      violations.push({
        file: file.path,
        line: declaration.line,
        text: `${declaration.property}: ${declaration.value}`,
        rule,
      });
    }
    if (
      LEFT_WIDTH_SCOPE.test(file.path) &&
      !declaration.context.some((prelude) => SKIPPED.test(prelude)) &&
      wideLeftEdge(declaration.property, declaration.value)
    ) {
      violations.push({
        file: file.path,
        line: declaration.line,
        text: `${declaration.property}: ${declaration.value}`,
        rule: RULES.leftWidth,
      });
    }
  }
  // A stylesheet's `@apply` draws the classes it names, so it keeps the left-edge rule (SU2) as a
  // script's classes do, in either package.
  for (const statement of parsed.statements.filter((entry) => entry.name === "apply")) {
    for (const rule of appliedEdgeProblems(file.path, statement.prelude)) {
      violations.push({
        file: file.path,
        line: statement.line,
        text: `@apply ${statement.prelude}`,
        rule,
      });
    }
  }
  if (file.path === MARKDOWN_STYLESHEET) {
    for (const { property, value, line } of parsed.declarations) {
      if (MARKDOWN_TOKEN_PROPERTY.test(property) && !tokensOnly(value)) {
        violations.push({
          file: file.path,
          line,
          text: `${property}: ${value}`,
          rule: RULES.markdownLiteral,
        });
      }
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

/** What a style key sets that the rules govern, or undefined. */
function styleKeyKind(key: string): string | undefined {
  if (key.startsWith("--")) return "a custom property, which can override a theme token";
  const camel = key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
  if (/colou?r$/i.test(camel) || STYLE_COLOUR_KEYS.has(camel)) return "a colour";
  if (/radius$/i.test(camel)) return "a radius";
  if (/^(min|max)?(height|blockSize)$/i.test(camel)) return "a height";
  if (/^(animation|transition)/i.test(camel)) return "motion";
  if (camel === "scale") return "a scale";
  if (camel === "cursor") return "a cursor";
  return undefined;
}

const STYLE_NAME = /(^|[a-z_])(style|styles|css|sx)$/i;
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

function isStyleObject(node: ts.ObjectLiteralExpression): boolean {
  const parent = node.parent;
  if (ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) {
    return parent.parent.name.getText() === "style";
  }
  if (ts.isVariableDeclaration(parent)) {
    return (
      STYLE_NAME.test(parent.name.getText()) ||
      (parent.type?.getText().includes("CSSProperties") ?? false)
    );
  }
  if (ts.isPropertyAssignment(parent))
    return /^(style|styles|css|sx)$/i.test(parent.name.getText());
  if (ts.isSatisfiesExpression(parent) || ts.isAsExpression(parent)) {
    return parent.type.getText().includes("CSSProperties");
  }
  if (ts.isCallExpression(parent)) {
    return (
      parent.expression.getText() === "Object.assign" &&
      /\.style$/.test(parent.arguments[0]?.getText() ?? "")
    );
  }
  return false;
}

/** The words of every string literal under `node`, with the node that holds each. */
function classWords(node: ts.Node): { word: string; at: ts.Node }[] {
  const words: { word: string; at: ts.Node }[] = [];
  const visit = (child: ts.Node) => {
    if (ts.isStringLiteralLike(child) || ts.isTemplateLiteralToken(child)) {
      for (const word of child.text.split(/\s+/)) if (word !== "") words.push({ word, at: child });
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return words;
}

/** The calls that join class lists: their arguments are the classes of one element. */
const CLASS_CALLS = new Set(["cn", "clsx", "cva", "cx", "twMerge"]);

/** A `className` attribute or a class call: the classes of one element. */
function isClassExpression(node: ts.Node): boolean {
  if (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) {
    return node.name.getText() === "className";
  }
  return (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    CLASS_CALLS.has(node.expression.text)
  );
}

/** The file's string constants by name, as `const ACCENT = "border-primary"` gives one. An object
 *  or an array gives the strings it holds, as `const TONE = { danger: "border-danger" }` does. */
function stringConstants(source: ts.SourceFile): Map<string, string> {
  const constants = new Map<string, string>();
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const value = node.initializer;
      const text =
        value !== undefined &&
        (ts.isObjectLiteralExpression(value) || ts.isArrayLiteralExpression(value))
          ? classWords(value)
              .map(({ word }) => word)
              .join(" ")
          : literal(value);
      if (text !== undefined) constants.set(node.name.text, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return constants;
}

/** The words of a class expression: its literals, and the file's constants that it names. */
function expressionWords(node: ts.Node, constants: ReadonlyMap<string, string>): string[] {
  const words: string[] = [];
  const visit = (child: ts.Node) => {
    const text =
      ts.isStringLiteralLike(child) || ts.isTemplateLiteralToken(child)
        ? child.text
        : ts.isIdentifier(child)
          ? constants.get(child.text)
          : undefined;
    if (text !== undefined) words.push(...text.split(/\s+/));
    ts.forEachChild(child, visit);
  };
  visit(node);
  return words;
}

/** A class without its variants and its important mark: `md:!h-10` gives `h-10`. */
function utilityOf(word: string): string {
  let depth = 0;
  let start = 0;
  for (let at = 0; at < word.length; at += 1) {
    if (word[at] === "[" || word[at] === "(") depth += 1;
    if (word[at] === "]" || word[at] === ")") depth -= 1;
    if (word[at] === ":" && depth === 0) start = at + 1;
  }
  return word.slice(start).replace(/^!|!$/g, "");
}

const HEIGHT = /^(min-h|h|size)-(.+)$/;
const inScale = (kind: string, value: string) =>
  (kind !== "min-h" && CONTROL_HEIGHTS.includes(Number(value))) ||
  (kind === "min-h" && Number(value) === TOUCH_MIN_HEIGHT);

// A list row's parts: the row blocks' files, a feature's row files, and what a `ListRow` or a
// `GroupHeader` element holds.
export const ROW_FILE =
  /^(\.\.\/ui\/src\/blocks\/(list-row|group-header)|src\/features\/[^/]+\/row(-[^/]+)?)\.tsx$/;
const ROW_TAGS = new Set(["ListRow", "GroupHeader"]);
const ROW_HEIGHT = /^(min-h|max-h|h)-(.+)$/;
const ROW_TOKENS = new Set(["list-row-1", "list-row-2"]);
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

function scriptViolations(
  file: SourceFile,
  source: ts.SourceFile,
  upstreamThemeLines: readonly number[],
  stripes: StripeParts
): DesignViolation[] {
  const violations: DesignViolation[] = upstreamThemeLines.map((line) => ({
    file: file.path,
    line,
    text: "import from upstream's theme",
    rule: RULES.upstreamTheme,
  }));
  const refuse = refuserOf(file, source, violations);
  const styleKey = (node: ts.Node, key: string) => {
    const what = styleKeyKind(key);
    if (what !== undefined) refuse(node, key, `${what} ${RULES.style}`);
  };

  // Only a file that names a left-width class can draw a stripe.
  const mayStripe = [...stripes.leftWidths].some((name) => file.text.includes(name));
  const constants = mayStripe ? stringConstants(source) : new Map<string, string>();
  // The UI package's parts take the border's colour from `data-slot`; the app's elements do not.
  const bare = !file.path.startsWith("../");
  // Inside a class expression, the expression is judged whole; outside, each literal is.
  let inClass = false;
  let inRow = ROW_FILE.test(file.path);
  const visit = (node: ts.Node) => {
    const opens = mayStripe && !inClass && isClassExpression(node);
    const row = !inRow && isRowElement(node);
    if (row) inRow = true;
    if (opens && drawsStripe(expressionWords(node, constants), stripes, bare)) {
      refuse(node, node.getText(), RULES.stripe);
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      const utilities = node.text.split(/\s+/).map(utilityOf);
      if (
        utilities.includes("rounded-full") &&
        !utilities.some((utility) => /^size-\d+(\.\d+)?$/.test(utility))
      ) {
        refuse(node, node.text, RULES.round);
      }
      if (mayStripe && !inClass && drawsStripe(node.text.split(/\s+/), stripes)) {
        refuse(node, node.text, RULES.stripe);
      }
      if (inRow) {
        for (const utility of utilities) {
          const height = ROW_HEIGHT.exec(utility)?.[2];
          if (height !== undefined && !ROW_TOKENS.has(height)) {
            refuse(node, utility, RULES.rowHeight);
          }
        }
      }
    }
    if (ts.isObjectLiteralExpression(node) && isStyleObject(node)) {
      for (const member of node.properties) {
        if (
          ts.isSpreadAssignment(member) ||
          (member.name !== undefined && ts.isComputedPropertyName(member.name))
        ) {
          const key = ts.isSpreadAssignment(member)
            ? undefined
            : (member.name as ts.ComputedPropertyName).expression;
          if (key !== undefined && ts.isStringLiteralLike(key)) styleKey(member, key.text);
          else refuse(member, member.getText(), RULES.styleProp);
        } else if (member.name !== undefined) {
          styleKey(
            member,
            ts.isStringLiteralLike(member.name) ? member.name.text : member.name.getText()
          );
        }
      }
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "style") {
      const value = node.initializer;
      const expression =
        value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined;
      if (expression === undefined || !ts.isObjectLiteralExpression(expression)) {
        refuse(node, node.getText(), RULES.styleProp);
      }
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const target = node.left;
      if (ts.isPropertyAccessExpression(target) && /\.style$/.test(target.expression.getText())) {
        if (target.name.text === "cssText") refuse(node, target.getText(), RULES.styleProp);
        else styleKey(node, target.name.text);
      }
      if (ts.isElementAccessExpression(target) && /\.style$/.test(target.expression.getText())) {
        const key = target.argumentExpression;
        if (ts.isStringLiteralLike(key)) styleKey(node, key.text);
        else refuse(node, target.getText(), RULES.styleProp);
      }
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "setProperty" &&
      /\.style$/.test(node.expression.expression.getText())
    ) {
      const key = node.arguments[0];
      if (key !== undefined && ts.isStringLiteralLike(key)) styleKey(node, key.text);
      else refuse(node, node.getText(), RULES.styleProp);
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText();
      if (tag === "style") refuse(node, "<style>", RULES.styleTag);
      const className = node.attributes.properties.find(
        (attribute): attribute is ts.JsxAttribute =>
          ts.isJsxAttribute(attribute) && attribute.name.getText() === "className"
      );
      if (
        className?.initializer !== undefined &&
        (NATIVE_CONTROL.has(tag) || UI_CONTROL.has(tag))
      ) {
        const words = classWords(className.initializer);
        const type = node.attributes.properties.find(
          (attribute): attribute is ts.JsxAttribute =>
            ts.isJsxAttribute(attribute) && attribute.name.getText() === "type"
        );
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

// ---- Lists: one scaffold (GP3) and one highlight (LR3) ----

const SCROLLER = /^overflow(-y)?-(auto|scroll)$/;
const VERTICAL_PADDING = /^(p|py|pt|pb)-/;
const LIST_TAGS = new Set(["ListView", "List"]);

/** Whether `node` draws a list of the scaffold among its descendants. */
function holdsList(node: ts.Node): boolean {
  let found = false;
  const visit = (child: ts.Node) => {
    if (found) return;
    if (
      (ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)) &&
      LIST_TAGS.has(child.tagName.getText())
    ) {
      found = true;
      return;
    }
    ts.forEachChild(child, visit);
  };
  ts.forEachChild(node, visit);
  return found;
}

/** A scroller that holds a list and pads it, and a row given `data-highlighted` by hand. */
function listViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  const violations: DesignViolation[] = [];
  if (!file.path.startsWith("src/")) return violations;
  const refuse = refuserOf(file, source, violations);
  const visit = (node: ts.Node) => {
    if (ts.isJsxAttribute(node) && node.name.getText() === "data-highlighted") {
      refuse(node, node.getText(), RULES.rowHighlight);
    }
    if (ts.isJsxElement(node)) {
      const className = node.openingElement.attributes.properties.find(
        (attribute): attribute is ts.JsxAttribute =>
          ts.isJsxAttribute(attribute) && attribute.name.getText() === "className"
      );
      const words =
        className?.initializer === undefined
          ? []
          : classWords(className.initializer).map(({ word }) => utilityOf(word));
      if (
        words.some((word) => SCROLLER.test(word)) &&
        words.some((word) => VERTICAL_PADDING.test(word)) &&
        holdsList(node)
      ) {
        refuse(node.openingElement, className?.getText() ?? "", RULES.scrollerPadding);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

// ---- The browser's doors: the network, storage, the unload prompt, native dialogs, the session ----
const NETWORK = new Set(["fetch", "WebSocket", "EventSource"]);
const STORAGE = new Set(["localStorage", "sessionStorage", "indexedDB"]);
const STORAGE_FILE = /^src\/(stores\/|browser\/storage\.ts$)/;
const DIALOG = new Set(["confirm", "alert", "prompt"]);
const GLOBAL_OBJECT = new Set(["window", "self", "globalThis"]);
const SESSION = new Set(["whoAmI", "whoAmIQuery"]);
const SESSION_FILE = "src/data/session.ts";
/** Names refused wherever they stand, a member's name included. */
const ANYWHERE = new Set([...SESSION, "onbeforeunload"]);

/**
 * The rule that a file at `path` breaks when it names `name`. A door's global is refused by its
 * name, whatever names it, so a binding of that name outside the door is refused too, and a bare
 * name is always the global.
 */
function doorRule(path: string, name: string): string | undefined {
  if (NETWORK.has(name) && !/^src\/(data|upstream)\//.test(path)) return RULES.network;
  if (STORAGE.has(name) && !STORAGE_FILE.test(path)) return RULES.storage;
  if (DIALOG.has(name)) return RULES.dialog;
  if (SESSION.has(name) && path !== SESSION_FILE && !path.startsWith("src/upstream/")) {
    return RULES.session;
  }
  if (name === "onbeforeunload" && !path.startsWith("src/browser/")) return RULES.unload;
  return undefined;
}

/** `window`, `self` or `globalThis`, or a member that is the window: `….window`, `….defaultView`. */
function isGlobalObject(node: ts.Expression): boolean {
  let bare = node;
  while (
    ts.isParenthesizedExpression(bare) ||
    ts.isNonNullExpression(bare) ||
    ts.isAsExpression(bare) ||
    ts.isSatisfiesExpression(bare)
  ) {
    bare = bare.expression;
  }
  if (ts.isIdentifier(bare)) return GLOBAL_OBJECT.has(bare.text);
  return (
    ts.isPropertyAccessExpression(bare) &&
    (GLOBAL_OBJECT.has(bare.name.text) || bare.name.text === "defaultView")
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
function doorViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  const unload = !file.path.startsWith("src/browser/");
  const session = file.path !== SESSION_FILE && !file.path.startsWith("src/upstream/");
  const violations: DesignViolation[] = [];
  const push = refuserOf(file, source, violations);
  const refuse = (node: ts.Node, rule: string | undefined) => {
    if (rule !== undefined) push(node, node.getText(), rule);
  };
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node)) {
      if (ANYWHERE.has(node.text) || namesAValue(node)) {
        refuse(node, doorRule(file.path, node.text));
      }
    } else if (
      ts.isPropertyAccessExpression(node) &&
      isGlobalObject(node.expression) &&
      !ANYWHERE.has(node.name.text)
    ) {
      refuse(node, doorRule(file.path, node.name.text));
    } else if (
      ts.isElementAccessExpression(node) &&
      ts.isStringLiteralLike(node.argumentExpression)
    ) {
      refuse(node, doorRule(file.path, node.argumentExpression.text));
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
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

// ---- Record links: one part writes them ----
/** The routes of a record's own page, which only `src/parts/refs` links to. */
const RECORD_ROUTE =
  /^routes\.(issue\.issue|agents\.live|project\.overview|priorities\.priority|document\.document|people\.person)$/;
const REFS_PART = "src/parts/refs/";

/** Each `PageLink` to a record route outside the refs part (rule RF2). */
function recordLinkViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  if (file.path.startsWith(REFS_PART)) return [];
  const violations: DesignViolation[] = [];
  const refuse = refuserOf(file, source, violations);
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === "PageLink"
    ) {
      for (const attribute of node.attributes.properties) {
        if (!ts.isJsxAttribute(attribute) || attribute.name.getText() !== "page") continue;
        const value = attribute.initializer;
        const expression =
          value !== undefined && ts.isJsxExpression(value) ? value.expression : undefined;
        if (expression !== undefined && RECORD_ROUTE.test(expression.getText())) {
          refuse(attribute, attribute.getText(), RULES.recordLink);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

// ---- One failure ----
const READ_VIEW_PART = "src/parts/read-view/";

/** Each `ErrorState` drawn outside the read-view part (rule ES6). */
function failureViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  if (file.path.startsWith(READ_VIEW_PART)) return [];
  const violations: DesignViolation[] = [];
  const refuse = refuserOf(file, source, violations);
  const visit = (node: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === "ErrorState"
    ) {
      refuse(node, "<ErrorState>", RULES.pageFailure);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

// ---- One record frame and one peek ----
/** The routes of the records the app rebuilt, which frame themselves. */
const REBUILT_RECORD_ROUTE = /^routes\.(agents\.live|priorities\.priority|document\.document)$/;
/** The files that may draw a `Pane`: the peek, and the Inbox's reading pane beside its list. */
const PANE_FILES = new Set(["src/parts/record-list/peek.tsx", "src/features/inbox/pane.tsx"]);

/** Each `pageRoute` of a rebuilt record that names no layout, and each `Pane` drawn outside the
 *  peek and the Inbox's pane (rules IV3 and IV4). */
function recordFrameViolations(file: SourceFile, source: ts.SourceFile): DesignViolation[] {
  const violations: DesignViolation[] = [];
  const refuse = refuserOf(file, source, violations);
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      node.expression.getText() === "pageRoute" &&
      node.arguments[0] !== undefined &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      const fields = node.arguments[0].properties;
      const record = fields.some(
        (field) =>
          ts.isSpreadAssignment(field) && REBUILT_RECORD_ROUTE.test(field.expression.getText())
      );
      const framed = fields.some(
        (field) =>
          ts.isPropertyAssignment(field) &&
          field.name.getText() === "layout" &&
          ts.isCallExpression(field.initializer) &&
          field.initializer.expression.getText() === "recordLayout"
      );
      if (record && !framed) refuse(node, node.getText(), RULES.recordFrame);
    }
    if (
      !PANE_FILES.has(file.path) &&
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText() === "Pane"
    ) {
      refuse(node, "<Pane>", RULES.peek);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return violations;
}

const UPSTREAM_THEME = join(UPSTREAM_WEB, "theme") + sep;

export interface DesignOptions {
  /** The files left out, by path; the config's list unless a test passes another. */
  exempt?: Readonly<Record<string, string>>;
}

/** The theme's tokens, read once per run. */
let themeOnDisk: ThemeTokens | undefined;

/** Every design rule the files break: classes compiled, stylesheets read, scripts parsed. */
export async function designViolations(
  files: readonly SourceFile[],
  { exempt = EXEMPT }: DesignOptions = {}
): Promise<DesignViolation[]> {
  themeOnDisk ??= themeTokens(
    readFileSync(UI_STYLESHEET, "utf8"),
    readFileSync(join(PACKAGE_ROOT, "src/tokens.css"), "utf8")
  );
  const tokens = themeOnDisk;
  const checked = files.filter((file) => exempt[file.path] === undefined);
  const stylesheets = checked.filter((file) => file.path.endsWith(".css"));
  const scripts = checked.filter((file) => /\.[cm]?[jt]sx?$/.test(file.path));
  const disk = filesWith(ownFiles(files));
  const cache = resolutionCache();
  const classes = await classViolations(scripts, tokens);
  const { stripes } = classes;
  const violations = [
    ...classes.violations,
    ...stylesheets.flatMap((file) => stylesheetViolations(file, tokens)),
    ...scripts.flatMap((file) => {
      const lines = importsOf(join(PACKAGE_ROOT, file.path), disk, cache)
        .filter((entry) => entry.file?.startsWith(UPSTREAM_THEME) === true)
        .map((entry) => entry.line);
      const source = parseScript(file.path, file.text);
      return [
        ...scriptViolations(file, source, lines, stripes),
        ...doorViolations(file, source),
        ...recordLinkViolations(file, source),
        ...failureViolations(file, source),
        ...recordFrameViolations(file, source),
        ...listViolations(file, source),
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
