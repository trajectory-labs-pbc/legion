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

export function variantOf(word: string): string {
  const at = word.lastIndexOf(utilityOf(word));
  return at > 0 ? word.slice(0, at).replace(/!$/, "") : "";
}
