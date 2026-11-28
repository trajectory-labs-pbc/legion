/** The parts of a class word: its utility, its variants and its important mark. */

/** A class without its variants and its important mark: `md:!h-10` gives `h-10`. */
export function utilityOf(word: string): string {
  let depth = 0;
  let start = 0;
  for (let at = 0; at < word.length; at += 1) {
    if (word[at] === "[" || word[at] === "(") depth += 1;
    if (word[at] === "]" || word[at] === ")") depth -= 1;
    if (word[at] === ":" && depth === 0) start = at + 1;
  }
  return word.slice(start).replace(/^!|!$/g, "");
}

/** A class's variants: `md:hover:border-l-4` gives `md:hover:`. */
export function variantOf(word: string): string {
  const at = word.lastIndexOf(utilityOf(word));
  return at > 0 ? word.slice(0, at).replace(/!$/, "") : "";
}
