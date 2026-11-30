import { describe, expect, test } from "bun:test";

import { highlight } from "./highlight";

/** A line in each language a fence may name, by the names people write. */
const LINES: readonly (readonly [string, string])[] = [
  ["sh", "echo $HOME"],
  ["bash", "echo $HOME"],
  ["shell", "echo $HOME"],
  ["css", "a { color: red; }"],
  ["diff", "+ added"],
  ["go", "func main() {}"],
  ["js", "const a = 1;"],
  ["javascript", "const a = 1;"],
  ["json", '{ "a": 1 }'],
  ["jsx", "const a = <b />;"],
  ["md", "# Title"],
  ["markdown", "# Title"],
  ["py", "def f(): pass"],
  ["python", "def f(): pass"],
  ["sql", "SELECT 1;"],
  ["ts", "let a: number = 1;"],
  ["typescript", "let a: number = 1;"],
  ["tsx", "const a: number = <b />;"],
  ["yaml", "a: 1"],
  ["yml", "a: 1"],
];

describe("highlight", () => {
  test.each(LINES)("draws %s as tokens and keeps its text", (language, line) => {
    const code = document.createElement("code");
    code.textContent = line;
    expect(highlight(code, language)).toBe(true);
    expect(code.querySelector(".token")).not.toBeNull();
    expect(code.textContent).toBe(line);
  });

  test("leaves a language it does not know as it is", () => {
    const code = document.createElement("code");
    code.textContent = "<b>Qapla'</b>";
    expect(highlight(code, "klingon")).toBe(false);
    expect(code.childNodes.length).toBe(1);
    expect(code.textContent).toBe("<b>Qapla'</b>");
  });
});
