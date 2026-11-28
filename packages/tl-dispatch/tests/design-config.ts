/**
 * The files the design rules leave out, each with its reason. Only this list exempts a file:
 * nothing a file says about itself does. Every file here still breaks a rule, or the suite
 * fails, so the list only shrinks.
 */
export const EXEMPT: Readonly<Record<string, string>> = {
  "src/parts/reading-aids/parts-height.ts":
    "writes the editable's minimum height from the parts' measured height: a class cannot hold a " +
    "height read at run time, and a transaction that carries it in the editable's attributes " +
    "makes ProseMirror write its selection over a caret move it has not read yet",
};

/**
 * TY6's named exceptions: by stylesheet, the selectors whose rule may set an uppercase or lowercase
 * text case, each with its reason. No other rule sets a case; a class never does.
 */
export const CASE_EXCEPTIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "src/parts/reading-aids/aids.css": {
    ".reading-aids-fold-kind":
      "the head line replaces upstream's kind label in a typed block's header, which upstream " +
      "draws uppercase",
  },
};
