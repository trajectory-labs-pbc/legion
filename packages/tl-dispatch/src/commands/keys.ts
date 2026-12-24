import { createKeymap, type Keymap } from "@/upstream/keys";

/** The first step of every chord: G jumps, N opens a create form, T opens a part of an issue. O alone opens a row's page. */
const CHORD_PREFIXES = ["g", "n", "t"] as const;

/** Keys the browser keeps. */
const BROWSER_KEYS = [
  "$mod+r",
  "$mod+t",
  "$mod+w",
  "$mod+n",
  "$mod+l",
  "$mod+d",
  "$mod+Shift+r",
  "$mod+Shift+c",
] as const;

const NOTHING = () => {};

/** The presses of a key in the engine's syntax: `"g i"` is `g`, then `i`. */
export function keySteps(keys: string): string[] {
  return keys.trim().split(/\s+/);
}

/** A step's modifiers and key: `"$mod+k"` is `$mod` and `k`. The engine reads no `+` key. */
export function splitStep(step: string): { modifiers: string[]; key: string } {
  const modifiers = step.split("+");
  const key = modifiers.pop() ?? "";
  return { modifiers, key };
}

/**
 * `keys` as the engine matches a press: it ignores Shift on a symbol or a digit, which already
 * says whether Shift is held, but compares it when it registers, so `?` and `Shift+?` would pass.
 */
function asMatched(keys: string): string {
  return keySteps(keys)
    .map((step) => {
      const { modifiers, key } = splitStep(step);
      const shiftInKey = key.length === 1 && key.toLowerCase() === key.toUpperCase();
      const kept = shiftInKey ? modifiers.filter((name) => name !== "Shift") : modifiers;
      return [...kept, key].join("+");
    })
    .join(" ");
}

/** A key engine that only takes registrations, in strict mode, so a conflict throws. */
export function keyChecker(held: readonly string[] = []): Keymap {
  const keymap = createKeymap({
    strict: true,
    isMac: false,
    setTimeout: () => 0,
    clearTimeout: NOTHING,
  });
  for (const [index, keys] of held.entries()) {
    keymap.register("global", [
      {
        id: `held-${index}`,
        keys: asMatched(keys),
        label: keys,
        effect: "moves nothing",
        run: NOTHING,
      },
    ]);
  }
  return keymap;
}

/** Why the engine cannot read `keys`, or undefined when it can. */
export function malformed(keys: string): string | undefined {
  try {
    keyChecker([keys]);
    return undefined;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Whether the checker refuses `keys`: one of them starts the other. */
export function refuses(checker: Keymap, keys: string): boolean {
  try {
    checker.register("global", [
      { id: "probe", keys: asMatched(keys), label: keys, effect: "moves nothing", run: NOTHING },
    ])();
    return false;
  } catch {
    return true;
  }
}

/** Whether `keys` and a key the checker holds match one press sequence, or one starts the other. */
export function clashes(checker: Keymap, keys: string): boolean {
  // The engine refuses only a strict prefix, so `keys` equals a held key exactly when that key
  // is a strict prefix of `keys` followed by a key nothing binds.
  return refuses(checker, keys) || refuses(checker, `${keys} F24`);
}

/**
 * Whether a held key and `keys` clash, checked one held key at a time, so held keys that clash
 * among themselves never throw. Each held key's checker is made once. With `startsOnly`, equal
 * keys pass and only one that starts the other clashes: two keys of one command run the same.
 */
export function clashChecker(): (held: string, keys: string, startsOnly?: boolean) => boolean {
  const checkers = new Map<string, Keymap>();
  return (held, keys, startsOnly = false) => {
    let checker = checkers.get(held);
    if (checker === undefined) {
      checker = keyChecker([held]);
      checkers.set(held, checker);
    }
    return startsOnly ? refuses(checker, keys) : clashes(checker, keys);
  };
}

/** Why a sequence of more than one press may not start as `keys` does, or undefined when it may. */
export function wrongChordStart(keys: string): string | undefined {
  const [first, ...rest] = keySteps(keys);
  if (rest.length === 0 || CHORD_PREFIXES.some((prefix) => prefix === first?.toLowerCase())) {
    return undefined;
  }
  const allowed = CHORD_PREFIXES.map((prefix) => prefix.toUpperCase())
    .join(", ")
    .replace(/, (?=[^,]*$)/, " nor ");
  return `the chord "${keys}" starts with neither ${allowed} (O alone opens a row's page)`;
}

const BROWSER = keyChecker(BROWSER_KEYS);

/** Whether `keys` is one press the browser keeps. */
export function browserKeeps(keys: string): boolean {
  return keySteps(keys).length === 1 && clashes(BROWSER, keys);
}
