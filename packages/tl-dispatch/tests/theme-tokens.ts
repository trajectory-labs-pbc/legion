/** A layer token's variable prefix: `z-raised` reads `--layer-raised`. */
export const LAYER = "--layer-";

/** A fade length's variable prefix: `duration-popup` reads `--duration-popup`. */
export const DURATION = "--duration-";

/** What a `transition-*` class compiles its length to: the `duration-*` class's, or the default. */
const DEFAULT_DURATION = /^var\(--tw-duration, var\(--default-transition-duration(, 150ms)?\)\)$/;

/** The variables the theme alone declares, and the theme keys their classes resolve through: a
 *  name ending in `-` is a namespace, any other one name. */
const THEME_ONLY = [
  LAYER,
  DURATION,
  "--z-index-",
  "--transition-duration-",
  "--disabled-opacity",
  "--default-transition-duration",
  "--opacity-disabled",
];

/** Whether `name` is the theme's alone, or is a reset (`--z-*: initial`) that clears one: Tailwind
 *  clears every key that starts with the reset's stem. */
function isThemeOnly(name: string): boolean {
  const reset = name.endsWith("-*") ? name.slice(0, -2) : undefined;
  return THEME_ONLY.some(
    (key) =>
      (key.endsWith("-") ? name.startsWith(key) : name === key) ||
      (reset !== undefined && key.startsWith(reset))
  );
}

/** Whether a declaration sets a name the theme alone declares. `@property` gives a variable its
 *  initial value, so a theme token's is the theme's alone. */
export const setsThemeOnly = (property: string, context: readonly string[]) =>
  isThemeOnly(property) ||
  context.some((prelude) => isThemeOnly(/^@property (.+)$/.exec(prelude)?.[1] ?? ""));

/** Whether `value` is `var(...)` of one of `names`, with no fallback and nothing around it. */
export const namesOne = (value: string, names: ReadonlySet<string>) =>
  names.has(/^var\(\s*(--[\w-]+)\s*\)$/.exec(value)?.[1] ?? "");

/** Whether a `z-index` names no layer token. */
export const unnamedLayer = (property: string, value: string, layers: ReadonlySet<string>) =>
  property === "z-index" && !namesOne(value, layers);

/** Whether a declaration is the `transition` shorthand, or sets a length that is neither the
 *  default nor a fade token. */
export const unnamedDuration = (property: string, value: string, durations: ReadonlySet<string>) =>
  property === "transition" ||
  (/^(transition-duration|--tw-duration)$/.test(property) &&
    !DEFAULT_DURATION.test(value) &&
    !namesOne(value, durations));
