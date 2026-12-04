/** Each symbol key of a US keyboard, by its position: the character it types, then with Shift. */
const SYMBOL_KEYS: Readonly<Record<string, readonly [string, string]>> = {
  Backquote: ["`", "~"],
  Digit1: ["1", "!"],
  Digit2: ["2", "@"],
  Digit3: ["3", "#"],
  Digit4: ["4", "$"],
  Digit5: ["5", "%"],
  Digit6: ["6", "^"],
  Digit7: ["7", "&"],
  Digit8: ["8", "*"],
  Digit9: ["9", "("],
  Digit0: ["0", ")"],
  Minus: ["-", "_"],
  Equal: ["=", "+"],
  BracketLeft: ["[", "{"],
  BracketRight: ["]", "}"],
  Backslash: ["\\", "|"],
  Semicolon: [";", ":"],
  Quote: ["'", '"'],
  Comma: [",", "<"],
  Period: [".", ">"],
  Slash: ["/", "?"],
};

/**
 * `event` with the character its press types. The engine matches a symbol by that character, and
 * a Mac reports Cmd and Shift with a symbol key as the character without Shift (`,` for Cmd,
 * Shift and comma), where other systems report it with Shift (`<`). The press then reads as the
 * one the catalog names (`$mod+<`) on both. Any other press is `event` itself.
 */
export function asTyped(event: KeyboardEvent): KeyboardEvent {
  const symbol = SYMBOL_KEYS[event.code];
  const modified = event.metaKey || event.ctrlKey;
  if (symbol === undefined || !event.shiftKey || !modified || event.key !== symbol[0]) return event;
  const key = symbol[1];
  return new Proxy(event, {
    get(target, property) {
      if (property === "key") return key;
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
